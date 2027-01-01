# Privacy and security

Keep real account material and browsing data out of the repository, screenshots and issue reports. Report security concerns privately to the repository owner using a minimal example with fictional input.

- The content script runs on the LinkedIn domains in the manifest so it can follow in-page navigation. It processes supported Jobs routes. Job text and short language excerpts stay in tab memory.
- The extension needs storage and alarms for local data and refresh scheduling. It contacts ind.nl to check the public work register. No job description is needed for this request.
- Native messaging is optional. On macOS the installer registers one extension ID and installs an on-demand helper with a private copy of Node. Reinstall the helper with a patched Node executable after upgrading your runtime.
- If enabled, ChatGPT research sends unresolved employer names and Netherlands context. The browser has no paid API fallback. Manage the weekly app cap and credit setting separately in ChatGPT Usage.
- Local SQLite databases can reveal employer searches. The migration copy can retain old data even after clearing current research. Neither database should be shared. Keep backups private.
- Sign out before removing the helper. If account material leaks, revoke the affected session and review connected apps. See the [guide](GUIDE.md) for storage and removal details.

To review a change, check the manifest, source, installer and rebuilt bundles. Run the [tests](TESTS.md) with temporary data. Never point test fixtures at a live browser profile or database.
