//! Export für NotebookLM & Co.: PDFs pro Ordner (Abschnitt) zu einer Datei
//! zusammenführen, andere Dateien mit sprechenden Namen übernehmen.

use std::{
    ffi::OsStr,
    fs,
    path::{Path, PathBuf},
};

use lopdf::{Document, Object, ObjectId};
use serde::Serialize;

use crate::download::sanitize;

#[derive(Serialize, Default, Debug)]
#[serde(rename_all = "camelCase")]
pub struct ExportSummary {
    /// Zusammengeführte PDF-Dateien im Ausgabeordner.
    pub merged: usize,
    /// Einzelne PDFs, die darin gelandet sind.
    pub pdfs: usize,
    /// Nicht-PDF-Dateien, die mit neuem Namen kopiert wurden.
    pub copied: usize,
    /// Dateien, die sich nicht verarbeiten ließen (z. B. verschlüsselte PDFs); sie wurden einzeln kopiert.
    pub fallback: usize,
}

fn is_pdf(p: &Path) -> bool {
    p.extension().and_then(OsStr::to_str).is_some_and(|e| e.eq_ignore_ascii_case("pdf"))
}

/// Natürliche Sortierung: "Vorlesung_2" vor "Vorlesung_10".
fn natural_key(s: &str) -> Vec<(bool, String)> {
    let mut out: Vec<(bool, String)> = Vec::new();
    for c in s.to_lowercase().chars() {
        let digit = c.is_ascii_digit();
        match out.last_mut() {
            Some((d, buf)) if *d == digit => buf.push(c),
            _ => out.push((digit, c.to_string())),
        }
    }
    out.into_iter()
        .map(|(d, s)| if d { (true, format!("{:0>12}", s)) } else { (false, s) })
        .collect()
}

pub fn merge_pdfs(paths: &[PathBuf]) -> Result<Document, String> {
    let mut max_id = 1;
    let mut pages: Vec<(ObjectId, Object)> = Vec::new();
    let mut objects = std::collections::BTreeMap::new();
    for p in paths {
        let mut doc = Document::load(p).map_err(|e| format!("{}: {e}", p.display()))?;
        doc.renumber_objects_with(max_id);
        max_id = doc.max_id + 1;
        for (_, id) in doc.get_pages() {
            let obj = doc.get_object(id).map_err(|e| e.to_string())?.to_owned();
            pages.push((id, obj));
        }
        objects.extend(doc.objects);
    }

    let mut out = Document::with_version("1.5");
    let mut catalog: Option<(ObjectId, Object)> = None;
    let mut pages_root: Option<(ObjectId, Object)> = None;
    for (id, obj) in objects.iter() {
        match obj.type_name().unwrap_or("") {
            "Catalog" => catalog = Some((catalog.map(|(i, _)| i).unwrap_or(*id), obj.clone())),
            "Pages" => {
                if let Ok(d) = obj.as_dict() {
                    let mut d = d.clone();
                    if let Some((_, Object::Dictionary(old))) = &pages_root {
                        d.extend(old);
                    }
                    pages_root = Some((pages_root.map(|(i, _)| i).unwrap_or(*id), Object::Dictionary(d)));
                }
            }
            "Page" | "Outlines" | "Outline" => {}
            _ => {
                out.objects.insert(*id, obj.clone());
            }
        }
    }
    let (pages_id, pages_obj) = pages_root.ok_or("Keine Seiten gefunden.")?;
    let (catalog_id, catalog_obj) = catalog.ok_or("Kein Katalog gefunden.")?;

    let mut kids = Vec::new();
    for (id, obj) in &pages {
        if let Ok(d) = obj.as_dict() {
            let mut d = d.clone();
            d.set("Parent", pages_id);
            out.objects.insert(*id, Object::Dictionary(d));
            kids.push(Object::Reference(*id));
        }
    }
    if let Ok(d) = pages_obj.as_dict() {
        let mut d = d.clone();
        d.set("Count", kids.len() as u32);
        d.set("Kids", kids);
        out.objects.insert(pages_id, Object::Dictionary(d));
    }
    if let Ok(d) = catalog_obj.as_dict() {
        let mut d = d.clone();
        d.set("Pages", pages_id);
        d.remove(b"Outlines");
        out.objects.insert(catalog_id, Object::Dictionary(d));
    }
    out.trailer.set("Root", catalog_id);
    out.max_id = out.objects.len() as u32;
    out.renumber_objects();
    out.adjust_zero_pages();
    out.compress();
    Ok(out)
}

fn unique(dir: &Path, stem: &str, ext: &str) -> PathBuf {
    let mut p = dir.join(format!("{stem}.{ext}"));
    let mut n = 2;
    while p.exists() {
        p = dir.join(format!("{stem} ({n}).{ext}"));
        n += 1;
    }
    p
}

fn walk(root: &Path, dir: &Path, rel: &mut Vec<String>, out: &Path, s: &mut ExportSummary) -> Result<(), String> {
    let mut files: Vec<PathBuf> = Vec::new();
    let mut dirs: Vec<PathBuf> = Vec::new();
    for e in fs::read_dir(dir).map_err(|e| e.to_string())?.flatten() {
        let p = e.path();
        let name = e.file_name().to_string_lossy().to_string();
        if name.starts_with('.') || name.ends_with(".part") {
            continue;
        }
        if p.is_dir() {
            dirs.push(p);
        } else if p.is_file() {
            files.push(p);
        }
    }
    files.sort_by_key(|p| natural_key(&p.file_name().unwrap_or_default().to_string_lossy()));
    dirs.sort_by_key(|p| natural_key(&p.file_name().unwrap_or_default().to_string_lossy()));

    let prefix = rel.join(" – ");
    let label = |name: &str| if prefix.is_empty() { name.to_string() } else { format!("{prefix} – {name}") };

    let pdfs: Vec<PathBuf> = files.iter().filter(|p| is_pdf(p)).cloned().collect();
    if !pdfs.is_empty() {
        let stem = sanitize(&if prefix.is_empty() {
            root.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_else(|| "Export".into())
        } else {
            prefix.clone()
        });
        let target = unique(out, &stem, "pdf");
        let merged = if pdfs.len() == 1 { Err("einzeln".to_string()) } else { merge_pdfs(&pdfs) };
        match merged.and_then(|mut d| d.save(&target).map(|_| ()).map_err(|e| e.to_string())) {
            Ok(()) => {
                s.merged += 1;
                s.pdfs += pdfs.len();
            }
            Err(_) => {
                // Einzelne PDF oder nicht lesbar: Dateien einzeln mit Abschnittsnamen übernehmen.
                let _ = fs::remove_file(&target);
                for p in &pdfs {
                    let stem = sanitize(&label(&p.file_stem().unwrap_or_default().to_string_lossy()));
                    if fs::copy(p, unique(out, &stem, "pdf")).is_ok() {
                        if pdfs.len() == 1 {
                            s.merged += 1;
                            s.pdfs += 1;
                        } else {
                            s.fallback += 1;
                        }
                    }
                }
            }
        }
    }
    for p in files.iter().filter(|p| !is_pdf(p)) {
        let stem = sanitize(&label(&p.file_stem().unwrap_or_default().to_string_lossy()));
        let ext = p.extension().and_then(OsStr::to_str).unwrap_or("bin");
        if fs::copy(p, unique(out, &stem, ext)).is_ok() {
            s.copied += 1;
        }
    }
    for d in dirs {
        if d == out {
            continue;
        }
        rel.push(d.file_name().unwrap_or_default().to_string_lossy().to_string());
        walk(root, &d, rel, out, s)?;
        rel.pop();
    }
    Ok(())
}

pub fn run(source: &Path, out: &Path) -> Result<ExportSummary, String> {
    if !source.is_dir() {
        return Err("Quellordner existiert nicht.".into());
    }
    fs::create_dir_all(out).map_err(|e| e.to_string())?;
    let mut s = ExportSummary::default();
    walk(source, source, &mut Vec::new(), out, &mut s)?;
    Ok(s)
}

#[cfg(test)]
mod tests {
    use super::*;
    use lopdf::{content::Content, dictionary, Stream};

    fn one_page(path: &Path, text: &str) {
        let mut doc = Document::with_version("1.5");
        let pages_id = doc.new_object_id();
        let content = doc.add_object(Stream::new(dictionary! {}, Content { operations: vec![] }.encode().unwrap()));
        let page_id = doc.add_object(dictionary! {
            "Type" => "Page", "Parent" => pages_id, "Contents" => content,
            "MediaBox" => vec![0.into(), 0.into(), 200.into(), 200.into()], "Title" => Object::string_literal(text),
        });
        doc.objects.insert(pages_id, Object::Dictionary(dictionary! {
            "Type" => "Pages", "Kids" => vec![page_id.into()], "Count" => 1,
        }));
        let catalog = doc.add_object(dictionary! { "Type" => "Catalog", "Pages" => pages_id });
        doc.trailer.set("Root", catalog);
        doc.save(path).unwrap();
    }

    #[test]
    fn natural_order() {
        assert!(natural_key("Vorlesung_2.pdf") < natural_key("Vorlesung_10.pdf"));
    }

    #[test]
    fn merges_pdfs_per_folder_and_copies_rest() {
        let tmp = std::env::temp_dir().join(format!("msync-export-{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let sec = tmp.join("src/Analysis I/01 Woche 1");
        fs::create_dir_all(&sec).unwrap();
        one_page(&sec.join("a.pdf"), "a");
        one_page(&sec.join("b.pdf"), "b");
        fs::write(sec.join("Folien.pptx"), b"x").unwrap();
        let out = tmp.join("out");
        let s = run(&tmp.join("src"), &out).unwrap();
        assert_eq!((s.merged, s.pdfs, s.copied), (1, 2, 1));
        let merged = out.join("Analysis I – 01 Woche 1.pdf");
        assert_eq!(Document::load(&merged).unwrap().get_pages().len(), 2);
        assert!(out.join("Analysis I – 01 Woche 1 – Folien.pptx").exists());
        let _ = fs::remove_dir_all(&tmp);
    }
}
