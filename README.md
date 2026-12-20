<p align="center">
  <img src="docs/banner.svg" alt="Moodle Sync" width="100%">
</p>

<p align="center">
  <b>Desktop app that indexes all your Moodle courses and downloads the materials you pick into a clean folder structure.</b><br>
  Fast, local, no third-party account.
</p>

<p align="center">
  <a href="../../releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/EinsLucaaa/moodle-sync?color=2F5BEA"></a>
  <a href="../../releases"><img alt="Downloads" src="https://img.shields.io/github/downloads/EinsLucaaa/moodle-sync/total?color=2F5BEA"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/github/license/EinsLucaaa/moodle-sync"></a>
  <img alt="Tauri 2" src="https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white">
  <img alt="Rust" src="https://img.shields.io/badge/Rust-stable-000000?logo=rust&logoColor=white">
  <img alt="Platforms" src="https://img.shields.io/badge/macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-lightgrey">
</p>

<p align="center">
  <a href="../../releases/latest"><b>⬇ Download the latest release</b></a>
  &nbsp;·&nbsp; <a href="#installation">Install guide</a>
  &nbsp;·&nbsp; <a href="#compatibility">Does it work with my university?</a>
</p>

<p align="center">
  <img src="docs/screenshots/overview.png" alt="Overview: new files since your last download" width="100%">
</p>

---

## What is it for?

Moodle is built for browsing, not for taking things with you. Before an exam you click through dozens of pages,
sections and folders to collect every slide deck, script and exercise sheet of a semester.

**Moodle Sync** does that for you:

- You sign in once. The app reads all your courses with their sections, files and links.
- You search, filter and select: one file, one week, one course or several courses at once.
- One click downloads everything into a tidy folder structure (`Course / 01 Week / File.pdf`).
- Next time you see **what is new or changed** right away and download only that.

Typical use cases:

| Situation | What Moodle Sync does |
| --- | --- |
| Start of the semester | Pull all courses into a folder structure in one go |
| Exam period | Search all courses for "graphs" and download only those files |
| Weekly | "Load 12 new" per course instead of clicking through everything again |
| Studying with AI | One folder per section as a source for e.g. NotebookLM or Anki cards |
| Offline access | Materials stored locally, no VPN or campus network needed |

## Screenshots

| Course detail | Downloads |
| --- | --- |
| <img src="docs/screenshots/course.png" alt="Course detail with sections and file status"> | <img src="docs/screenshots/downloads.png" alt="Download queue with progress"> |
| **Settings** | **Dark mode** |
| <img src="docs/screenshots/settings.png" alt="Download settings"> | <img src="docs/screenshots/dark.png" alt="Overview in dark mode"> |

## Features

**Index**
- Multiple Moodle accounts, switch from the sidebar. The university favicon is fetched automatically.
- Courses, sections, files, folders and links (Moodle's "URL" activity).
- Local cache, automatic refresh on start (interval configurable) and a manual refresh button.

**Find**
- Overview page with "new since your last download", per-course counts and recent downloads.
- `⌘K` palette jumps to courses, files and actions.
- Filter by file type (PDF, slides, sheets, archives, code, links …) and by "new only".
- Sort by course order, name, date or size.
- Favorites and hideable courses.
- Quick Look preview (macOS) without downloading everything first.

**Download**
- Select by click, `Shift` + click for ranges, `⌘A` for everything visible.
- Background download queue with per-file progress, cancel, retry for failed files and a history.
- Remembered destination folder **per course**, optional folders per course and section.
- **New / changed detection:** the app remembers what you already have. Changed files are replaced.
- Configurable parallelism (1–8), retries on network errors.
- Dock progress and a notification when everything is done.
- Links are saved as `.webloc` (macOS) or `.url` files.

**Export and updates**
- **NotebookLM export:** merges the PDFs of each folder (course / section) into one file with a descriptive name
  (`Analysis I – 01 Week 1.pdf`) and copies other files with matching names. Start it from the Downloads page.
- **Auto-update:** the app checks GitHub Releases on start and installs signed updates with one click.
- **Languages:** German and English, switchable under Settings → Appearance (default follows your system).

## Installation

### Prebuilt app
Grab the file for your system from the [latest release](../../releases/latest):

| System | File |
| --- | --- |
| macOS, Apple Silicon (M1 and newer) | `Moodle.Sync_<version>_aarch64.dmg` |
| macOS, Intel | `Moodle.Sync_<version>_x64.dmg` |
| Windows | `Moodle.Sync_<version>_x64-setup.exe` (or `.msi`) |
| Linux | `.AppImage` (self-updating), `.deb` or `.rpm` |

Once installed, the app **updates itself**: it checks GitHub Releases on start and installs signed updates with one
click. Every update is verified against a public key built into the app.

> The builds are **not signed with an Apple Developer or Windows code-signing certificate** (that costs money; the
> project is free and open source). Expect a warning on first launch:
>
> - **macOS** may report "Moodle Sync is damaged". The app is fine; it is just the quarantine flag. Move the app to
>   **Applications**, then run once:
>
>   ```bash
>   xattr -dr com.apple.quarantine "/Applications/Moodle Sync.app"
>   ```
>
>   For "unverified developer", use **System Settings → Privacy & Security → Open Anyway** instead.
> - **Windows** SmartScreen: click **More info → Run anyway**.
>
> If you would rather not trust a binary, [build it from source](#build-from-source); the release workflow in
> `.github/workflows/release.yml` shows exactly how the published files are built.

### Build from source
Requirements: [Node](https://nodejs.org) 22+, [pnpm](https://pnpm.io), [Rust](https://rustup.rs) and the
[Tauri system dependencies](https://tauri.app/start/prerequisites/).

```bash
pnpm install
pnpm tauri:dev     # desktop app in development mode
pnpm tauri:build   # production bundle (.app/.dmg, .msi, .deb/.AppImage)
pnpm dev           # frontend only, in the browser, with demo data
```

## Getting started

1. Start the app, enter your **Moodle address** (e.g. `moodle.my-university.edu`), username and password.
2. Wait for the index to finish, which takes a few seconds depending on the number of courses.
3. Open a course, select files, **Download**, pick a destination folder. Done.

## Compatibility

Login goes through Moodle's **mobile web service** (`/login/token.php`), the same interface the official Moodle app
uses.

| Case | Works? |
| --- | --- |
| Regular Moodle login (username and password) | Yes |
| University SSO / Shibboleth / SAML | Usually **no**, because there is no password login |
| Mobile web service disabled by the admin | No |
| Files in courses, folders, links | Yes |
| Assignment submissions, forum attachments, videos from streaming plugins | Not included |

If the official Moodle app works at your university, there is a good chance Moodle Sync does too.

## Privacy and security

- **No server in between.** The app talks only to your Moodle instance. No telemetry, no tracking.
- Your **password is not stored**, only an access token. It lives in the **system keychain** (macOS Keychain,
  Windows Credential Manager, Secret Service on Linux). Only if no keychain is available does it fall back to
  `accounts.json` in the app data folder (macOS: `~/Library/Application Support/dev.lucaaa.moodlesync/`,
  permissions `600`). Tokens from older versions are migrated automatically. Removing the account deletes it.
- The token is sent **only to your own Moodle host**, never to other servers, not even on redirects.
- Destination paths coming from the server are sanitized (no `..`, no special characters); files always end up inside
  the folder you chose.
- The index and download history are stored locally in the same data folder.

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `⌘K` / `Ctrl K` | Search and actions |
| `/` | Focus the file filter |
| `⌘A` | Select all visible files |
| `Shift` + click | Select a range |
| `Esc` | Clear selection, clear filter, go back |

## Tech

| Layer | Stack |
| --- | --- |
| App shell | [Tauri 2](https://tauri.app), Rust |
| Network / downloads | `reqwest` (rustls), `tokio`, streaming with `.part` files |
| UI | React 19, Vite, Tailwind CSS 4 |
| Components | [shadcn/ui](https://ui.shadcn.com) (base-ui), `cmdk`, `lucide-react` |

```
src/            React UI (components, pages, helpers, demo data)
src-tauri/      Rust backend (Moodle API, downloads, history, favicon)
docs/           Banner and screenshots
.github/        Release workflow (bundles for all platforms on a v* tag)
```

Tests: `cargo test --manifest-path src-tauri/Cargo.toml` (path sanitizing, URL normalization, index parsing).

## Roadmap

- [x] Export for NotebookLM: merge PDFs per section, meaningful file names
- [x] Token in the system keychain instead of a file
- [x] Auto-update (Tauri updater with signatures, served from GitHub Releases)
- [x] English UI
- [ ] Signed macOS and Windows builds (needs an Apple Developer ID and a Windows code-signing certificate)

## Releasing

Pushing a `v*` tag runs the release workflow: it builds all platforms, then publishes the release automatically
(including `latest.json` for the updater at `releases/latest/download/latest.json`).

One-time setup for signed updates: generate a key with `pnpm tauri signer generate -w ~/.tauri/moodle-sync.key`,
put the public key into `plugins.updater.pubkey` in `src-tauri/tauri.conf.json`, and add the private key as the GitHub
secret `TAURI_SIGNING_PRIVATE_KEY` (plus `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` if you set one). Keep the key safe:
without it you cannot ship updates to existing installs.

## Contributing

Issues and pull requests are welcome, especially reports about Moodle setups that do not work (include your Moodle
version if you know it, but **never post tokens, passwords or your Moodle address if it identifies you**). For larger
changes please open an issue first. Before sending a PR, run:

```bash
pnpm lint && pnpm build && cargo test --manifest-path src-tauri/Cargo.toml
```

UI strings live in the code as German source text with English translations in `src/lib/en.ts` (`t("…")`); new
strings need an entry there.

**Security issues:** please report them privately through GitHub's "Report a vulnerability" button under the
Security tab instead of a public issue.

## Usage note

Moodle Sync is meant for **your own access to your own courses**, just as you could open them in the browser. Respect
your university's terms of use and the copyright on the materials: do not share what is not meant to be shared. The
project is not affiliated with Moodle Pty Ltd.

## License

[MIT](LICENSE)
