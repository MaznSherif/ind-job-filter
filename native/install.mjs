// Install this user's Chrome native host. No daemon, global PATH changes, or browser-profile edits.
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  mkdirSync,
  copyFileSync,
  chmodSync,
  writeFileSync,
  renameSync,
  readFileSync,
  existsSync,
} from 'node:fs';
const id = process.argv[2];
if (
  process.platform !== 'darwin' ||
  !/^[a-p]{32}$/.test(id || '') ||
  Number(process.versions.node.split('.')[0]) < 22 ||
  !process.getBuiltinModule?.('node:sqlite')?.DatabaseSync
)
  throw Error('Use Node 22.14+ with SQLite on macOS and supply the Chrome extension ID.');
const name = 'com.ind_job_filter.research';
const dir = join(homedir(), 'Library', 'Application Support', 'IND Job Filter', id);
const hosts = join(
  homedir(),
  'Library',
  'Application Support',
  'Google',
  'Chrome',
  'NativeMessagingHosts'
);
const file = join(hosts, name + '.json');
const origin = 'chrome-extension://' + id + '/';
const hostPath = join(dir, 'launch');
if (existsSync(file) && JSON.parse(readFileSync(file, 'utf8')).path !== hostPath)
  throw Error('Another installation is registered.');
process.umask(0o077);
mkdirSync(dir, { recursive: true, mode: 0o700 });
mkdirSync(hosts, { recursive: true });
const here = dirname(fileURLToPath(import.meta.url));
function install(dest, source, executable = false, copy = false) {
  const tmp = dest + '.' + process.pid + '.tmp';
  if (copy) copyFileSync(source, tmp, 1);
  else writeFileSync(tmp, source, { flag: 'wx' });
  chmodSync(tmp, executable ? 0o700 : 0o600);
  renameSync(tmp, dest);
}
install(join(dir, 'node'), process.execPath, true, true);
for (const f of ['host.mjs', 'jose-LICENSE.md', 'node-LICENSE'])
  install(join(dir, f), join(here, f), false, true);
install(join(dir, 'origin'), origin);
install(
  hostPath,
  '#!/bin/sh\ncd -P -- "$(/usr/bin/dirname "$0")" || exit 1\nexec /usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin "$PWD/node" "$PWD/host.mjs" "$@"\n',
  true
);
install(
  file,
  JSON.stringify(
    {
      name,
      description: 'IND Job Filter · local ChatGPT plan connection',
      path: hostPath,
      type: 'stdio',
      allowed_origins: [origin],
    },
    null,
    2
  )
);
console.log('Installed the per-user IND Job Filter host for ' + id);
