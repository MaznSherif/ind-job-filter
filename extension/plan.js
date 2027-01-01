'use strict';
const el = (id) => document.getElementById(id);
const call = (action, params = {}) => chrome.runtime.sendMessage({ type: 'plan', action, ...params });
const messages = {
  database:
    'SQLite unavailable. Automatic research is paused. Check the Mac helper and reload the extension.',
  permission_native:
    'The Chrome worker does not have native messaging access. Reload IND Job Filter and retry.',
  missing: 'Chrome did not find the native messaging host for this profile.',
  origin: 'Chrome denied the native connection. Check the extension ID and host registration.',
  cannot_start: 'Chrome found the helper but could not launch it.',
  exited: 'The Mac helper closed before completing the request.',
  transport: 'Chrome could not exchange messages with the Mac helper.',
  helper:
    'Chrome couldn’t reach the Mac helper. Check its installation and the native messaging permission.',
  limit: 'The ChatGPT usage limit was reached. Check Manage usage before enabling research again.',
  denied: 'Sign-in was cancelled or access was declined. Only local matching is active.',
  invalid_request: 'Update the Mac helper before connecting a new account.',
  ineligible: 'This account, workspace or region does not allow the requested ChatGPT feature.',
  identity:
    'This sign-in did not match the saved registration. Select the original account or use a different ChatGPT account.',
  timeout: 'Sign-in timed out. Start a new sign-in when ready.',
  unsupported:
    'This model or account cannot run the requested search. Pick a compatible model or leave research paused.',
  no_search: 'This response did not include a completed web search. Research is paused.',
  model: 'No compatible GPT model is available for this connection.',
  permission: 'ChatGPT plan usage was not granted. Reconnect to enable it.',
  interrupted: 'The connection ended before the answer was complete.',
  network: 'The helper could not complete the request. Check your connection and retry.',
  reconnect: 'Please reconnect ChatGPT to resume research.',
  revoke:
    'Signed out locally. Remote sign-out could not be confirmed. Disconnect this app in ChatGPT settings.',
  busy: 'A request is already in progress. Wait for it to finish.',
};
const pending =
  'Complete sign-in and grant ChatGPT plan access in the new tab. This page will update automatically.';
function show(text, error = false) {
  el('notice').textContent = text;
  el('notice').classList.toggle('error', error);
}
let busy = false;
let current = '';
let connected = false;
function updateActions() {
  const other = el('profiles').value !== current && !!el('profiles').value;
  el('connect').hidden = connected && !other;
  el('disconnect').hidden = other || el('disconnect').dataset.visible !== 'yes';
  el('retry').hidden = other || el('retry').dataset.visible !== 'yes';
}
async function loadProfiles() {
  if (!(await chrome.permissions.contains({ permissions: ['nativeMessaging'] }))) return;
  const result = await call('profiles');
  if (!result?.ok || !Array.isArray(result.profiles)) return;
  const profiles = result.profiles;
  current = String(profiles.find((p) => p.current)?.index ?? '');
  el('profiles').replaceChildren(
    ...profiles.map(
      (p) =>
        new Option(
          'Account ' + (p.index + 1) + ' · ' + p.state + (p.current ? ' (current)' : ''),
          String(p.index)
        )
    )
  );
  if (current) el('profiles').value = current;
  el('accounts').hidden = !profiles.length;
}
async function showResults() {
  const results = el('results');
  const data = await call('dailyResults').catch(() => null);
  const stats = data?.library;
  el('backup').hidden = !data?.sqlite;
  el('database').textContent = stats
    ? data.sqlite
      ? 'SQLite · local'
      : 'Chrome · local'
    : 'Unavailable';
  el('library').textContent = stats
    ? stats.total +
      (stats.total === 1 ? ' saved employer' : ' saved employers') +
      ' · ' +
      stats.listed +
      ' listed · ' +
      stats.related +
      ' related · ' +
      (stats.total - stats.listed - stats.related) +
      ' unresolved. Checked against the IND register of ' +
      new Date(data.date + 'T12:00:00Z').toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }) +
      '.'
    : 'Company counts unavailable.';
  results.hidden = !data?.saved;
  if (results.hidden) return;
  const { saved, added, baseline, beyond } = data;
  results.textContent =
    'Today’s saved research added ' +
    added +
    (added === 1 ? ' match' : ' matches') +
    ' across ' +
    saved +
    (saved === 1 ? ' employer.' : ' employers.') +
    (beyond === null
      ? ''
      : ' Checks after the first ' + baseline + ' added ' + beyond + ' of those matches.');
}
async function draw(refreshProfiles = false) {
  const { prefs: p, used } = await call('status');
  if (!p) {
    el('status').textContent = 'Paused';
    el('database').textContent = 'Unavailable';
    el('library').textContent = 'No changes made to your saved companies.';
    show(messages.database, true);
    return;
  }
  el('status').textContent = p.enabled ? 'Using ChatGPT plan' : p.connected ? 'Paused' : 'Local only';
  el('controls').hidden = !p.connected;
  connected = p.connected && !['permission', 'reconnect', 'identity'].includes(p.error);
  el('disconnect').dataset.visible = p.connected || p.error ? 'yes' : 'no';
  el('retry').dataset.visible =
    !p.connected && ['network', 'model', 'limit'].includes(p.error) ? 'yes' : 'no';
  if (refreshProfiles) await loadProfiles();
  updateActions();
  el('connect').textContent = p.error === 'permission' ? 'Enable ChatGPT plan' : 'Continue with ChatGPT';
  if (p.connected) {
    el('models').replaceChildren(...p.models.map((m) => new Option(m.title, m.id)));
    el('models').value = p.model;
    el('enabled').checked = p.enabled;
    el('cap').value = p.cap;
    el('count').textContent = used + ' of ' + p.cap + ' checks used today';
  }
  void showResults();
  if (p.error)
    show(messages[p.error] || 'Research paused. Your local matches are still available.', true);
  else if (p.enabled)
    show(
      used >= p.cap
        ? 'Today’s limit is reached. Local matches and saved research remain available.'
        : 'Open a LinkedIn Jobs search or refresh an existing one to check unresolved companies.'
    );
  else
    show(
      p.connected
        ? 'Automatic checks are paused. You can still see saved evidence.'
        : 'Connect with your ChatGPT plan to search public company information. You can pause research at any time.'
    );
}
async function operate(action, params = {}) {
  if (busy) return;
  busy = true;
  el('profiles').disabled = true;
  document.querySelectorAll('button').forEach((b) => (b.disabled = true));
  try {
    if (action === 'connect' || action === 'connectNew') {
      const granted = await chrome.permissions.request({ permissions: ['nativeMessaging'] });
      if (!granted) {
        show('Allow Chrome to communicate with the local helper to connect.', true);
        return;
      }
      show(pending);
    }
    const res = await call(action, params);
    await draw(['connect', 'connectNew', 'logout', 'models'].includes(action));
    if (res?.error)
      show(messages[res.error] || 'The request could not finish. Research is paused.', true);
    if (action === 'clear' && res?.cleared !== undefined)
      show('Cleared saved research. Automatic checks are paused.');
  } catch {
    show('Could not reach the extension. Reload this page and try again.', true);
  } finally {
    busy = false;
    el('profiles').disabled = false;
    document.querySelectorAll('button').forEach((b) => (b.disabled = false));
  }
}
el('profiles').onchange = updateActions;
el('connect').onclick = () =>
  operate('connect', el('profiles').value ? { profile: Number(el('profiles').value) } : {});
el('different').onclick = () => operate('connectNew');
el('retry').onclick = () => operate('models');
el('disconnect').onclick = () => operate('logout');
el('clear').onclick = () => operate('clear');
el('save').onclick = () =>
  operate('update', {
    enabled: el('enabled').checked,
    model: el('models').value,
    cap: Number(el('cap').value),
  });
chrome.storage.onChanged.addListener((c) => {
  if (busy) return;
  if (c.aiPrefs) void draw();
  if (c.aiRevision || c.revision || c.libraryReview || c.libraryCleared) void showResults();
  if (c.aiUse)
    el('count').textContent = c.aiUse.newValue.used + ' of ' + el('cap').value + ' checks used today';
});
draw(true)
  .then(() => {
    el('connect').disabled = false;
    el('different').disabled = false;
  })
  .catch(() => show('Reload the extension settings to continue.', true));
