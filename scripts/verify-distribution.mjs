import assert from 'node:assert/strict';
import { log } from 'node:console';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { argv } from 'node:process';
import { URL } from 'node:url';
import ts from 'typescript';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const manifest = JSON.parse(read('hacs.json'));
const pkg = JSON.parse(read('package.json'));
const lock = JSON.parse(read('package-lock.json'));
const checksumFile = `${manifest.filename}.sha256`;

assert.equal(manifest.name, 'Household List Intake');
assert.equal(manifest.filename, 'household-list-intake-card.js');
assert.match(manifest.homeassistant, /^\d{4}\.\d{1,2}\.\d+$/);
assert.equal(lock.version, pkg.version, 'Package and lockfile versions must match');
assert.equal(lock.packages[''].version, pkg.version, 'Root lockfile version must match');
assert.equal(lock.packages[''].license, pkg.license, 'Root lockfile license must match');

const tag = argv[2];
if (tag) {
  assert.match(tag, /^v\d+\.\d+\.\d+$/, 'Use a stable vMAJOR.MINOR.PATCH tag');
  assert.equal(tag, `v${pkg.version}`, 'The tag must match package.json');
}

const dist = new URL('../dist/', import.meta.url);
assert.deepEqual(
  readdirSync(dist).filter((filename) => filename !== checksumFile),
  [manifest.filename],
  'The distribution must contain one standalone module',
);

const bundle = read(`dist/${manifest.filename}`);
assert.ok(bundle.includes(read('LICENSE').trim()), 'Include the project license in the module');
assert.ok(bundle.includes(read('node_modules/lit/LICENSE').trim()), 'Include the Lit license');
const source = ts.createSourceFile(manifest.filename, bundle, ts.ScriptTarget.Latest, true);
function verifyImports(node) {
  const externalReference =
    ts.isImportDeclaration(node) ||
    (ts.isExportDeclaration(node) && node.moduleSpecifier) ||
    (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword);
  assert.ok(!externalReference, 'The module must bundle all JavaScript dependencies');
  ts.forEachChild(node, verifyImports);
}
verifyImports(source);

const sha = createHash('sha256').update(bundle).digest('hex');
writeFileSync(new URL(checksumFile, dist), `${sha}  ${manifest.filename}\n`);
log(`Verified ${manifest.filename} for v${pkg.version} (SHA-256 ${sha})`);
