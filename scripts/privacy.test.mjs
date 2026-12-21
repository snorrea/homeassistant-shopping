import assert from 'node:assert/strict';
import test from 'node:test';
import { inspect } from './privacy.mjs';

test('only exempts the exact Dependabot support trailer in commits', () => {
  const trailer = 'Signed-off-by: dependabot[bot] <support' + '@github.com>';
  assert.equal(inspect('Update\n\n' + trailer, 'commit'), undefined);
  assert.ok(inspect(trailer, 'blob'));
  assert.ok(inspect(trailer.replace('support', 'person'), 'commit'));
  assert.ok(inspect(trailer.replace('dependabot[bot]', 'someone'), 'commit'));
});

test('author, committer and annotated tag identities must use no-reply addresses', () => {
  for (const field of ['author', 'committer', 'tagger']) {
    const type = field === 'tagger' ? 'tag' : 'commit';
    const header = field + ' Example <';
    assert.ok(inspect(header + 'dev@example.org> 1 +0000\n\nTest', type));
    assert.ok(inspect(header + 'dev@laptop> 1 +0000\n\nTest', type));
    assert.equal(
      inspect(header + '123+dev@users.noreply.github.com> 1 +0000\n\nTest', type),
      undefined,
    );
    assert.equal(inspect(header + 'noreply@github.com> 1 +0000\n\nTest', type), undefined);
  }
});
test('private addresses and workstation paths are caught without echoing them', () => {
  for (const prefix of ['10.1', '172.16', '172.31', '192.168']) {
    const addr = prefix + '.2.4';
    assert.equal(inspect('http://' + addr + ':8123', 'blob'), 'private IPv4 address');
  }
  for (const base of ['/home/', '/Users/', 'C:\\Users\\']) {
    assert.equal(inspect(base + 'person/file', 'blob'), 'personal home directory');
  }
  assert.ok(inspect('dev@' + 'laptop.local', 'blob'));
  assert.equal(inspect('127.0.0.1 172.32.0.1 172.15.1.1 hello@example.com', 'blob'), undefined);
});
test('checks messages and files for key material, credentials and token shapes', () => {
  for (const value of [
    '-----BEGIN ' + 'OPENSSH PRIVATE KEY-----',
    'smb://' + 'user:pass@host/',
    'eyJ' + 'x'.repeat(15) + '.' + 'x'.repeat(24) + '.' + 'x'.repeat(25),
  ]) {
    assert.ok(inspect(value, 'blob'));
    assert.ok(inspect('\n\n' + value, 'commit'));
  }
});
