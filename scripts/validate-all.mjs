#!/usr/bin/env node
import {spawnSync} from 'node:child_process';

const checks = [
  {name: 'static/prototype', script: 'scripts/validate-prototype.mjs', kind: 'estático'},
  {name: 'static/build-editor', script: 'scripts/validate-build-editor.mjs', kind: 'estático'},
  {name: 'static/world-data', script: 'scripts/validate-world-data.mjs', kind: 'estático'},
  {name: 'static/repository-scope', script: 'scripts/validate-repository-scope.mjs', kind: 'estático'},
  {name: 'executable/save', script: 'scripts/test-local-save.mjs', kind: 'executável'},
  {name: 'executable/domain', script: 'tests/domain/physics-domain.test.mjs', kind: 'executável'},
  {name: 'executable/terrain-relief', script: 'tests/domain/mountain-relief.test.mjs', kind: 'executável'},
  {name: 'executable/build-info', script: 'tests/domain/build-info.test.mjs', kind: 'executável'},
  {name: 'executable/build-placement', script: 'tests/domain/build-placement.test.mjs', kind: 'executável'},
  {name: 'executable/ballistics', script: 'tests/domain/ballistics.test.mjs', kind: 'executável'},
  {name: 'executable/backpack', script: 'tests/domain/backpack.test.mjs', kind: 'executável'},
  {name: 'executable/fp-actions', script: 'tests/domain/fp-actions.test.mjs', kind: 'executável'},
];

const failures = [];
for (const check of checks) {
  console.log(`\n[gate] ${check.kind}: ${check.name} (${check.script})`);
  const result = spawnSync(process.execPath, [check.script], {encoding: 'utf8'});
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.status !== 0) {
    failures.push(`${check.script} falhou com código ${result.status ?? 'desconhecido'}`);
  }
}

if (failures.length) {
  console.error('\nvalidate-all: FAIL');
  for (const failure of failures) console.error(`- regra/arquivo: ${failure}`);
  process.exit(1);
}
console.log('\nvalidate-all: PASS');
