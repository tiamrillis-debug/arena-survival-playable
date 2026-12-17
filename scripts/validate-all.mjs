#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const groups = [
  {
    label: 'Testes executáveis',
    scripts: ['test-local-save.mjs', 'test-physics-domain.mjs']
  },
  {
    label: 'Validações estáticas e de dados',
    scripts: ['validate-prototype.mjs', 'validate-build-editor.mjs', 'validate-world-data.mjs', 'validate-repository-scope.mjs']
  }
];

const failures = [];
for (const group of groups) {
  console.log(`\n== ${group.label} ==`);
  for (const name of group.scripts) {
    const file = path.join(root, 'scripts', name);
    if (!fs.existsSync(file)) {
      console.error(`[FAIL] scripts/${name}: arquivo de validação obrigatório ausente`);
      failures.push(`scripts/${name}: arquivo ausente`);
      continue;
    }

    console.log(`\n$ node scripts/${name}`);
    const result = spawnSync(process.execPath, [file], {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 8 * 1024 * 1024
    });
    if (result.stdout) process.stdout.write(result.stdout);
    if (result.stderr) process.stderr.write(result.stderr);
    if (result.error) {
      console.error(`[FAIL] scripts/${name}: não foi possível executar: ${result.error.message}`);
      failures.push(`scripts/${name}: ${result.error.message}`);
    } else if (result.status !== 0) {
      const detail = result.signal ? `sinal ${result.signal}` : `código ${result.status}`;
      console.error(`[FAIL] scripts/${name}: processo terminou com ${detail}`);
      failures.push(`scripts/${name}: ${detail}`);
    }
  }

  // Se um teste executável falhar, nenhuma validação estática pode produzir
  // um resultado agregado positivo para o protótipo.
  if (failures.length && group.label === 'Testes executáveis') {
    console.error('\nValidações estáticas ignoradas porque um teste executável falhou.');
    break;
  }
}

if (failures.length) {
  console.error(`\nvalidate-all: FAIL (${failures.length} falha(s))`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log('\nvalidate-all: PASS — testes executáveis e validações estáticas aprovados.');
