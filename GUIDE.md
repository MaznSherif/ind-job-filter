# Setup and data guide

[Back to the README](README.md)

**Netherlands only.** The extension checks each job's location before matching the employer or requesting research. Dutch country labels, towns, municipalities and familiar metro names qualify, including for remote work. The offline list uses [Statistics Netherlands, Woonplaatsen in Nederland 2026](https://www.cbs.nl/nl-nl/cijfers/detail/86312NED). Locations shared with [Belgium’s postcode list](https://www.bpost.be/nl/postcodevalidatie-tool), such as Hasselt, require a Dutch country label or a province that distinguishes the location. The extension skips jobs abroad, jobs without a recognizable location and broad regions such as Europe. They stay visible without a badge and use no lookup budget. The popup counts them as skipped. The rule uses the location on the card, so it can miss a Dutch job when the card omits the country and the place name is ambiguous.

![Sample cards rendered by the extension](screenshots/example.png)

## Browse companies

Click **IND Job Filter → Browse companies**. The same page opens from **ChatGPT research → Browse companies and evidence**.

- **Saved employers** shows every stored search, including companies with no verified match. Filter by status or sort by name or research date. Search for an employer, a registered legal name or a KVK number. Search also covers other names and numbers found in the evidence.
- **IND register** shows every row from the local work register. A row represents an actual entry. Where an employer match points to that row, select the saved employer in the details panel to inspect the relationship.
- Select a company to see the match explanation, registered entities, KVK numbers and dated links to the IND and any saved sources. **Match source** identifies the particular research link behind the badge. Other saved links can refer to different companies. A listed parent does not establish the employer's own status. Expired evidence awaiting cleanup cannot establish a match.
- Use the arrows or type a page number to jump through the list. On a small screen, **Back to companies** returns to the results. On desktop, the up and down arrow keys move between focused rows on the same page.
- **Reload local data** reads the register and employer library again. Searching, filtering, and browsing make no ChatGPT requests and leave LinkedIn filters unchanged. Opening an external evidence link visits the source site.

![Illustrative company library with sample records](screenshots/library.png)

## SQLite storage on macOS

Open **IND Job Filter → ChatGPT research → Local company library** to see the storage type and counts. The existing Mac helper manages the database. No background server or extra extension permission is needed. A fresh installation that has never enabled the Mac helper can use Chrome storage until native messaging is granted.

The files are in `~/Library/Application Support/IND Job Filter/<extension-id>/` in your Mac account.

| File | Purpose |
| --- | --- |
| `ind.sqlite` | Live company records, evidence, register, settings and daily counter |
| `ind-migration.sqlite` | One-time verified copy from the initial migration |

**Upgrade in place.** The 0.5.0 helper is unchanged in 0.7.0. For older versions, install the updated helper before reloading the existing unpacked extension. Keep the same extension ID and profile. The first import checks every field, the database structure and all evidence links in the live file and backup. Only after verification does the extension remove the old company and register records from Chrome. Chrome retains the database identifier, a small mirror of control values and notifications for the popup and Jobs tabs. Authentication remains separate. The weekly app limit and credit switch stay in ChatGPT Usage.

The files are local to your Mac and readable by your macOS account. The extension ZIP excludes both databases and all account files. Open the database read-only for inspection. If it becomes unavailable, automatic research stops and the extension can still match against its bundled register. Restore access to the same helper and database, then reload the extension. Replacing the live file with an earlier snapshot could discard newer research or roll back a usage counter. The one-time copy is not an ongoing backup.

## Company library

**Upgrading in place** keeps the existing Chrome profile’s settings, connection, daily usage and unexpired research. Reload the unpacked extension in place to keep the same ID. Open **ChatGPT research** to see the number of saved employers and their current register matches. This count covers saved searches. It excludes names that were resolved entirely by the local register without research.

| Saved research | Time before expiry |
| --- | --- |
| Trading name for the same entity | 180 days |
| Parent, subsidiary or other group relationship | 90 days |
| Completed search without evidence | 30 days |

The library retains names, public sources, KVK numbers when available, relationship types and original lookup dates. The extension checks them against the current local register and removes expired entries during maintenance. A register update can add or remove a match without a new ChatGPT request. Expired searches become eligible for a new lookup when the employer appears again in an active Dutch Jobs search.

**Duplicate listings** share a lookup, even across tabs. For example, “B.V. Example” and “Example BV” share a key. “Example N.V.” and “Example Holding B.V.” keep separate keys. Each result updates the relevant badges as soon as it arrives. A direct register match takes priority over a saved corporate link.

## Research with your ChatGPT plan

The initial connection uses [Sign in with ChatGPT for local projects](https://developers.openai.com/siwc/token-sharing-open-source). The extension works without signing in. On a Mac with Node 22.14+ with SQLite support, use `node native/install.mjs <extension-id>` from this folder with the ID shown in Chrome. The helper runs on demand through Chrome native messaging. The installer places an isolated copy of your Node executable and the bundled helper in your user Library and restricts the Chrome host to that ID.

1. Open the extension icon and choose **ChatGPT research**. For a first sign-in, choose **Continue with ChatGPT**. For a different account or workspace, select **Use a different ChatGPT account**. This starts a new registration without reusing an earlier workspace’s ID. Allow Chrome to communicate with the helper, choose the intended account in OpenAI, and review plan access. A sign-in link expires after 15 minutes.
2. Check **Using ChatGPT plan** and refresh an existing LinkedIn Jobs page. The extension uses the model catalog for the signed-in account, preferring Luna or a mini model if available. Choose another available model, pause research or adjust the daily limit in the same settings.
3. Checks use your ChatGPT plan. There is no platform API key or fallback. Use [ChatGPT Usage](https://chatgpt.com/settings/usage) to cap the share available to this app and leave app credit spending disabled to avoid using additional ChatGPT credits. Plan or search restrictions pause research. After resolving a limit, check Enabled and save.
4. Only unresolved companies from active Jobs tabs are eligible. Each request sends an employer name and Netherlands context for public web research. The helper does not send LinkedIn cookies, account data, job descriptions or the IND register. The daily limit defaults to five on a fresh installation. You can select 1, 5, 10, 25 or 100 in **New companies per day**. Changing this setting preserves today's count and the separate weekly limit in ChatGPT. Each attempted lookup counts once per local calendar day and may perform several searches. Reading a saved result uses no additional checks.
5. Check the source linked in a research badge. The code requires a completed web search and a matching source URL. It checks the proposed legal name and any returned KVK against the local register. It never promotes research alone to a direct Listed badge. Check the citation for ownership. Confirm sponsorship with the employer.

![ChatGPT research settings](screenshots/research.png)

**Daily results.** ChatGPT research shows how many of today's saved employer checks add a positive badge beyond current local matching. When every attempt has a saved result, the summary also shows the contribution of checks beyond the first five. These totals span all Jobs tabs and can include earlier checks from before the location rule. They use only saved evidence, without requesting new research. A positive badge does not guarantee sponsorship for the vacancy.

**Switching accounts.** To return to a saved account, choose its numbered registration and click **Continue with ChatGPT**. Each registration is bound to one account and workspace. The helper keeps them separate on this Mac, even if a previous setup did not finish. Sign-out revokes the current session and retains its registration for later use. An incomplete or cancelled login leaves automatic checks paused. A new registration becomes current only after identity and plan permissions have been verified. Saved employer evidence and the daily cap are local to this Chrome profile and shared across registrations.

## Understand a badge

| Badge | Interpretation |
| --- | --- |
| ✓ Listed | A supplied KVK number matches, or the full employer name has one matching entry after accounting for a recognised legal form. The panel explains which check succeeded. |
| ✓ Brand match | The brand matches one complete website name in the register after removing its domain suffix and legal form. Verify the KVK on the contract. |
| ✓ Name linked | Research found a trading name for the same entity. Its legal name and any supplied KVK were checked against the register. Check the linked source before relying on it. |
| ↳ Parent listed | Research found a parent with a matching IND entry. Verify who would employ you. |
| ↳ Group listed | At least one documented member of the employer’s group appears in the work register. The card does not identify a specific contracting entity. [ING’s annual report](https://ing.com/binaries/content/assets/documents/annual-reports/2025-ing-bank-nv-annual-report.pdf#page=228) documents its group companies. |
| ↳ Subsidiary | The employer has a documented connection to a separately listed subsidiary. For [Ofiniti’s acquisition of Teqplay](https://teqplay.com/blog/ofiniti-acquires-teqplay-press-release/), the extension checks Teqplay’s KVK 61880213 against the current local register before showing this badge. |
| ? Possible or Unclear | A similar name, shared brand or conflicting legal form needs a closer look. The panel shows up to four candidates. |
| – No match | The local checks found no evidence. A different legal name may be listed. |

The extension checks a supplied KVK first, then the full registered name, including legal forms at either end. It checks same-entity evidence and complete website brands before considering parents, subsidiaries or group links. This order also applies to saved research. A shared first word alone cannot earn a Listed badge. Conflicting legal forms and competing website names stay uncertain unless an employer can be distinguished with stronger evidence.

**Green** marks employer name and KVK matches, including separately labelled brand and trading-name matches. **Teal** marks related companies. **Amber** means the match needs review. **Grey** means no match was found. **Blue** means research is in progress. The symbols and wording also distinguish the categories.

- **Eneco**, **N.V. Eneco** and **Eneco N.V.** resolve to N.V. Eneco (KVK 24246970). Longer names like Eneco Zakelijk do not compete with this full match. [View the sample badge](screenshots/eneco.png).
- **Alfen** remains unclear because both Alfen B.V. and Alfen N.V. appear in the bundled register. An explicit legal form distinguishes the two.
- **bol** can match Bol.com B.V. (KVK 32147382) even when a parent was found earlier. **Booking** and **Dealroom** follow the same rule. The extension keeps words like “Holding” and “Nederland” in the legal name. Brand matches can still refer to a different business with the same short name.
- **ING Nederland** and **ING** show Group listed. The details panel shows which of ING Bank N.V., ING Bank Personeel B.V. and ING Groep N.V. appear in the local register. **ING Bank** resolves to ING Bank N.V. directly.

When a name ends in Nederland, Netherlands, The Netherlands or NL, the extension checks the complete name first. If it finds no direct match, it can use the shorter name to find possible matches or verified relationships. A country label alone cannot establish the employer.

**Confirm the employer and sponsorship for the specific job.** Ask the recruiter “Which legal entity would sign my contract, and would it sponsor me as a highly skilled migrant for this role?” See the [IND requirements](https://ind.nl/en/residence-permits/work/highly-skilled-migrant).

## Filters and controls

- Open the toolbar icon and untick categories to hide matching cards. Leave **Possible or unclear** enabled to keep employers that advertise under a short brand name.
- Keep **Related company listed** enabled to show Group listed and Subsidiary badges, including ING Nederland and Ofiniti.
- **Show all** restores filtered cards. The top switch turns the badges and filtering off together. Saved settings apply to all Jobs tabs in your Chrome profile.
- Counts describe recognised card layouts already loaded on the page. The original LinkedIn count remains unchanged. Cards with no identifiable employer are left alone. A supported selected-job header can have a badge without affecting the list count.
- **Check** contacts the IND for an updated copy. An automatic check runs when the local publication month is out of date, retrying at most about once a day. The last verified copy remains available if an update fails.

![Extension popup](screenshots/settings.png)

## Local data and limitations

The bundled [IND Public Register Work](https://ind.nl/en/public-register-recognised-sponsors/public-register-work) is dated 1 December 2026 and contains 13,128 entries. The extension keeps the updated register and settings in SQLite when the Mac helper is active. It caches matches in memory on the tab. The IND updates the register monthly. Refreshes are independent of job lookups. Use **Clear research and pause** to delete the company library and pause future checks. This leaves the register, filters, daily usage counter and the separate migration backup intact. The initial snapshot may contain earlier company names and public sources until you remove it.

The content script is registered on www.linkedin.com, nl.linkedin.com and linkedin.com so it can follow navigation into Jobs without a full page reload. It only checks employer and job text on Jobs routes. Language evidence stays in the current tab. It does not open job listings, send applications or access private LinkedIn APIs. The extension also requests storage, alarms and ind.nl access.

This version uses local name matching and manually verified relationships for ING and Ofiniti. It rechecks each linked KVK against the current register. ChatGPT research can suggest additional links. See [testing](TESTS.md).

## Troubleshooting and removal

- If badges are missing, confirm the switch is on, choose **Show all**, check Chrome site access and reload the Jobs tab. If the samples work and the site does not, LinkedIn may be showing a different layout.
- For a new build, use the reload button on the extension card in Chrome, then reload affected tabs.
- To disconnect, open **ChatGPT research**, clear research and choose **Sign out**. You can also disconnect in ChatGPT settings. The helper stores the renewable session outside Chrome in owner-only files and retains the registration ID for reconnection. To remove the helper after sign-out, back up any SQLite files you want to keep first. Removing the helper directory deletes those files too. Remove its manifest at `~/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.ind_job_filter.research.json` and its extension-specific directory under `~/Library/Application Support/IND Job Filter/`. Keep session files private.
- Removing the Chrome extension alone leaves the helper and SQLite files on disk. To uninstall, choose **Remove** on the extension card in `chrome://extensions`, then reload any open Jobs pages. You may turn off Developer mode if you no longer need it.

## Developer notes

To update the location list from the [CBS StatLine API](https://opendata.cbs.nl/ODataApi/OData/86312NED), download its [Woonplaatsen](https://opendata.cbs.nl/ODataApi/OData/86312NED/Woonplaatsen) and [TypedDataSet](https://opendata.cbs.nl/ODataApi/OData/86312NED/TypedDataSet) responses. Run `node tests/import-places.cjs places.json regions.json` with those files in that order, then rebuild.

To update the shared place names in `src/locations.ts`, compare the normalized names with columns B through E in [bpost’s alphabetical postcode list](https://www.bpost.be/sites/default/files/zipcodes/zipcodes_alpha_nl_2025.xls). Compare both complete names and names without parenthetical qualifiers. The 2025 bpost list shares 24 place names and the province name Limburg with the 2026 CBS list.

The ready-to-load files live in `extension/`. TypeScript sources are in `src/`. With Node 22.14+ and built-in SQLite, run `npm ci` and `npm run build` from this folder. To exercise the browser suite, run `npx playwright-core install --no-shell chromium` followed by `npm test`. To import a fresh snapshot from a saved official IND work register HTML page, run `npm run register -- /path/to/work-register.html`. The importer validates the new table before overwriting the snapshot.
