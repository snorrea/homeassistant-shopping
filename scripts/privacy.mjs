import { execFileSync } from 'node:child_process';
import { error, log } from 'node:console';
import { readFileSync } from 'node:fs';
import process, { argv } from 'node:process';
import { pathToFileURL } from 'node:url';

const noReply = /^(?:[^@\s]+@users\.noreply\.github\.com|noreply@github\.com)$/i;
const checks = [
  [
    'private IPv4 address',
    /(?<![\w.])(?:10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])|192\.168)(?:\.\d{1,3}){2}(?!\w|\.\d)/,
  ],
  [
    'personal home directory',
    /(?:[a-z]:[\\/]+Users[\\/]+|\/Users\/|\/home\/)(?!runner\/)[^/\\\s]+[\\/]/i,
  ],
  ['private key', /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/],
  ['possible Home Assistant token', /\beyJ[\w-]{10,}\.[\w-]{20,}\.[\w-]{20,}/],
  ['credential in URL', /\b(?:https?|smb|ssh):\/\/[^/\s$]+:[^/\s$]+@/i],
];

export function inspect(text, type) {
  if (type === 'commit' || type === 'tag') {
    for (const m of text
      .split('\n\n', 1)[0]
      .matchAll(/^(author|committer|tagger) .*<([^>]*)> /gm)) {
      if (!noReply.test(m[2])) return m[1] + ' email is not a GitHub no-reply address';
    }
  }
  for (const [reason, pattern] of checks) if (pattern.test(text)) return reason;
  // Dependabot uses a public support address in its generated commit trailer.
  const content =
    type === 'commit'
      ? text.replace(/^Signed-off-by: dependabot\[bot\] <support@github\.com>$/gm, '')
      : text;
  for (const [email] of content.matchAll(/[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/gi)) {
    if (
      !noReply.test(email) &&
      email !== 'cursoragent@cursor.com' &&
      !/@example\.(org|com|net)$/i.test(email)
    )
      return 'possible personal email';
  }
}

function git(args, input) {
  return execFileSync('git', args, {
    input,
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['pipe', 'pipe', 'pipe'],
  });
}

function run() {
  const tips =
    argv[2] === '--pre-push'
      ? readFileSync(0, 'utf8')
          .trim()
          .split(/\r?\n/)
          .filter(Boolean)
          .map((line) => line.split(' ')[1])
          .filter((id) => !/^0+$/.test(id))
      : [argv[2] ?? 'HEAD'];
  if (!tips.length) return;
  if (!tips.every((id) => id === 'HEAD' || /^[a-f0-9]{40}$/.test(id)))
    throw Error('Invalid revision');
  // Check every reachable revision, including items added and deleted between pushes.
  const records = git(['rev-list', '--objects', ...tips])
    .toString()
    .trim()
    .split('\n');
  const ids = records.map((record) => record.split(' ')[0]);
  const data = git(['cat-file', '--batch'], ids.join('\n') + '\n');
  let offset = 0;
  for (const expected of ids) {
    const end = data.indexOf(10, offset);
    const [id, type, size] = data.toString('ascii', offset, end).split(' ');
    if (id !== expected || !/^\d+$/.test(size)) throw Error('Missing object');
    const bytes = data.subarray(end + 1, end + 1 + Number(size));
    offset = end + 2 + Number(size);
    if (type === 'tree' || bytes.includes(0)) continue;
    const reason = inspect(bytes.toString(), type);
    if (reason) {
      error(
        'Privacy check blocked ' +
          type +
          ' ' +
          id.slice(0, 12) +
          ': ' +
          reason +
          '. See docs/RELEASING.md.',
      );
      process.exitCode = 1;
    }
  }
  if (!process.exitCode) log('Privacy check passed for ' + ids.length + ' Git objects.');
}

if (argv[1] && import.meta.url === pathToFileURL(argv[1]).href) {
  try {
    run();
  } catch {
    error('Could not inspect the Git history. Push blocked. Check the checkout and object sizes.');
    process.exitCode = 1;
  }
}
