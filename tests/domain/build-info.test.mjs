import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {loadReleaseInfo} from '../../prototype/release-info.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'arena-build-info-'));
const output = path.join(tempDir, 'build-info.json');
const sha = '0123456789abcdef0123456789abcdef01234567';
const publishedAt = '2026-12-17T05:12:34.000Z';
const changelog = fs.readFileSync(path.join(root, 'MAP_CHANGELOG.md'), 'utf8');
const expectedVersion = changelog.match(/^##\s+(\d+\.\d+\.\d+)\b/m)?.[1];
assert.ok(expectedVersion, 'o changelog precisa começar com uma versão semântica');

try {
  const result = spawnSync(process.execPath, [path.join(root, 'scripts/generate-build-info.mjs'), output], {
    cwd: root,
    encoding: 'utf8',
    env: {...process.env, ARENA_BUILD_NUMBER: '214', ARENA_COMMIT_SHA: sha, ARENA_PUBLISHED_AT: publishedAt}
  });
  assert.equal(result.status, 0, result.stderr || result.stdout || 'o gerador de metadados falhou');
  const info = JSON.parse(fs.readFileSync(output, 'utf8'));
  assert.equal(info.version, expectedVersion);
  assert.equal(info.build, 214);
  assert.equal(info.commit, sha.slice(0, 7));
  assert.equal(info.publishedAt, publishedAt);
  assert.equal(info.timeZone, 'America/Sao_Paulo');
  const previousDocument = globalThis.document;
  const previousFetch = globalThis.fetch;
  const elements = [{textContent: ''}, {textContent: ''}];
  globalThis.document = {title: '', querySelectorAll: () => elements};
  try {
    globalThis.fetch = async (url, options) => {
      assert.ok(String(url).includes('build-info.json'));
      assert.equal(options.cache, 'no-store');
      return {ok: true, json: async () => info};
    };
    assert.equal(await loadReleaseInfo(), info);
    assert.ok(elements.every(element => element.textContent.includes(`VERSÃO ${expectedVersion} · BUILD #214 · ${sha.slice(0, 7)}`)));
    assert.ok(elements[0].textContent.includes('PUBLICADA 17/12/2026, 02:12 (BRASÍLIA)'));
    assert.equal(globalThis.document.title, `ARENA SURVIVAL — Arquipélago de Várzea v${expectedVersion}`);
    globalThis.fetch = async () => ({ok: false, status: 404});
    assert.equal(await loadReleaseInfo(), null);
    assert.ok(elements.every(element => element.textContent === 'DESENVOLVIMENTO · SEM PUBLICAÇÃO'));
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
    if (previousFetch === undefined) delete globalThis.fetch;
    else globalThis.fetch = previousFetch;
  }
  console.log('build-info: PASS');
} finally {
  fs.rmSync(tempDir, {recursive: true, force: true});
}
