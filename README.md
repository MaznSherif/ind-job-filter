# IND Job Filter

A Chrome extension for people looking for work in the Netherlands. It adds two clickable badges to eligible LinkedIn job cards. One checks the employer against the Dutch IND work register. The other checks whether the vacancy asks for Dutch or accepts English alone.

**Chrome 120+ · Manifest V3 · v0.7.0**  
[Install](#install) · [Language labels](#language-labels) · [Employer matches](#employer-matches) · [Company library](#company-library) · [Privacy](SECURITY.md) · [Development](#development) · [License](#license)

![Five fictional job listings showing independent employer and language badges](screenshots/example.png)

## Install

1. Download and extract the repository or clone it into a folder you can keep. The browser files are already built.
2. Open `chrome://extensions` in desktop Chrome. Enable **Developer mode** and select **Load unpacked**. Choose the **extension** subfolder containing `manifest.json`.
3. Pin **IND Job Filter** and select **Try sample jobs** in the popup. The five fictional vacancies work offline without an account or API key.
4. Reload an existing LinkedIn Jobs tab. Select a job to load its description. Choose either badge for the evidence. Press Escape to close the panel.

**Updating an existing installation** — Update the files in place, reload the extension in Chrome and refresh Jobs tabs. Keep the same path and Chrome profile to preserve the extension ID and connection to your library. The v0.5.0 native helper is unchanged in v0.7.0.

Review [LinkedIn’s policy on browser extensions](https://www.linkedin.com/help/linkedin/answer/a1341387) before use. Modifying site pages can carry account restrictions. The project is independent of LinkedIn, IND and OpenAI.

## Language labels

| Badge | What the posting says |
| --- | --- |
| Dutch required | Dutch proficiency is requested, possibly alongside English. Look for the level in the evidence. |
| English OK | English alone is explicitly accepted, English and Dutch are alternatives, or the employer describes working in English and makes Dutch optional. |
| Dutch optional | Dutch is a preference or explicitly unnecessary. The language needed in its place remains unclear. |
| English mentioned | The job mentions English without resolving whether Dutch is also necessary. |
| Check wording | Conditions, ambiguity or conflicting statements need a closer look. |
| Not stated | The loaded description has no recognized language condition. |
| Not checked | No usable description or language clue is available. Select the job to load its text. |

The rules recognize English and Dutch phrases. A posting written in English does **not** establish that English alone is sufficient. For example, “Fluent English required” leaves the Dutch requirement open. Adding “Dutch is a plus” changes the interpretation to **English OK**.

![Example language evidence in a fictional posting](screenshots/language.png)

The extension reads job titles, snippets and the selected description when available. It does not open every job in the background. Expand truncated text to include more details. The badge updates when LinkedIn loads more text. Results are tied to the job ID in the tab and disappear on reload. Language checks use no model, network requests, SQLite records or ChatGPT allowance. These are rule-based hints. Review the original wording, especially for conditional requirements and other languages.

## Employer matches

| Indicator | Evidence |
| --- | --- |
| Listed | KVK number or an unambiguous full name, accounting for legal forms at either end. |
| Brand match or Name linked | A unique website brand or a documented trading name corresponding to a registered entity. Check the contract name. |
| Parent listed, Group listed or Subsidiary | A related entity appears in the register. This does not establish the hiring entity’s status. |
| Possible or Unclear | Similar names, competing candidates or a different legal form. |
| No match | No verified evidence for the displayed employer. Another legal name may be listed. |
| Checking | Optional employer research is in progress. |

Direct matches take precedence over corporate links. Open the badge for registered names, KVK numbers, the publication date and any related source. **Recognition does not guarantee sponsorship for a vacancy.** Confirm the contracting entity and whether it will sponsor the role with the recruiter.

The toolbar popup filters loaded cards by employer status. All categories start visible. **Show all** restores hidden cards. The master switch pauses both badges and filtering. The extension only matches recognizable Netherlands locations. Jobs abroad and ambiguous locations stay visible without badges and consume no checks.

## Company library

Select **Browse companies** in the popup. **Saved employers** lists researched companies, including searches with no verified match. **IND register** lists every entry in the local work register. Search by name or KVK, filter by status and open a record to inspect its sources. Browsing makes no ChatGPT requests.

![Company library with sample research records](screenshots/library.png)

The included [IND work register](https://ind.nl/en/public-register-recognised-sponsors/public-register-work) snapshot contains 13,128 entries dated 1 December 2026. The extension checks for a newer publication when its copy is from an earlier month. Use **Check** to request a refresh. Failed validation leaves the last good copy intact.

The optional helper stores register data, research, settings and daily usage in SQLite. New installations can use Chrome storage for local matching. Research expires after 180 days for trading names, 90 days for corporate relationships and 30 days for searches without evidence. See the [setup and data guide](GUIDE.md) for migration, backups, account switching and removal.

## Optional employer research

Local matching works without sign-in. On macOS, you can install the native helper with Node.js 22.14+ and built-in SQLite. Replace the placeholder with the ID shown in Chrome.

```sh
node native/install.mjs YOUR_EXTENSION_ID
```

Open **ChatGPT research**, grant native messaging access and follow **Continue with ChatGPT**. Check your app limit and credit settings in [ChatGPT Usage](https://chatgpt.com/settings/usage) before enabling automatic research. The daily setting defaults to five new companies on fresh installations and supports up to 100. The separate weekly allowance and credit switch are managed in ChatGPT. This project has no paid API fallback.

Only unresolved employers from active, eligible Jobs tabs qualify. Each lookup sends the employer name and Netherlands context for public web research. It excludes job descriptions and LinkedIn account information. The extension checks the resulting evidence against the local register. Inspect citations before relying on a match.

## Development

Use Node.js 22.14+ with npm and SQLite support. Run from the project root.

```sh
npm ci
npm run build
npx playwright-core install --no-shell chromium
npm test
```

| Path | Purpose |
| --- | --- |
| `src/` | Matching, language rules, job identification, UI, storage and optional research |
| `extension/` | Unpacked Chrome extension, bundled register, icons and compiled browser code |
| `native/` | macOS installer, compiled helper and third-party notices |
| `tests/` | Rule tests, import tools, isolated SQLite tests and Chromium fixtures |
| `screenshots/` | Examples generated from test data |

Edit TypeScript in `src/` and rebuild before reloading Chrome. The settings-page script `extension/plan.js` is maintained directly. See [testing](TESTS.md), [data sources and support](GUIDE.md), [security](SECURITY.md) and [release notes](CHANGELOG.md).

## License

Copyright © 2027 Mazen Sherif.

You may use, modify and redistribute IND Job Filter under the [GNU General Public License, version 3 only](LICENSE) (`GPL-3.0-only`). The software comes without warranty.

Third-party components retain their own licenses. See the notices for [jose](native/jose-LICENSE.md) and [Node.js](native/node-LICENSE). The IND register and location data remain subject to their publishers’ terms. See the [data sources](GUIDE.md).
