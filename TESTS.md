# Testing IND Job Filter

Use a temporary development directory and Node.js 22.14+ with built-in SQLite. From the root, run the [development commands](README.md#development). The build type-checks the TypeScript and regenerates the four browser bundles and native helper.

## Automated coverage

- `matching.cjs` checks names, legal forms, KVK, direct-match priority and the packaged register.
- `locations.cjs` exercises Dutch locations, foreign jobs and ambiguous names.
- `language.cjs` covers English and Dutch proficiency, optional language skills, alternatives, conflicting instructions, non-language uses of “Dutch”, missing text and quote limits.
- `plan.mjs` and `accounts.mjs` use simulated identities, searches and usage limits. They need no live ChatGPT account.
- `sqlite.mjs` verifies migration, backup integrity, database identity, usage persistence and error handling against temporary databases.
- `browser.cjs` and `library.cjs` load the real extension into isolated Chromium with synthetic job pages. They check job switching, stale description handling, evidence panels, filters, narrow layouts, the library and settings.

Run one language test suite with `node tests/language.cjs`. Run `npm test` for the complete suite. Review generated screenshots under `test-results/`. Only include reviewed sample data in `screenshots/`.

## Manual smoke test

1. Load the unpacked extension and choose **Try sample jobs**. Check for five independent language results and five employer badges.
2. Open the first language badge. Verify that the quoted English and Dutch sentences explain the result. Press Escape and open the IND badge to check its evidence separately.
3. Hide one employer category, restore **Show all** and check that the language badges still correspond to the correct jobs.
4. Open **Browse companies** and search the register for a legal name or KVK. This should work without signing in.
