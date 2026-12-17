#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const changelog = fs.readFileSync(path.join(root, 'MAP_CHANGELOG.md'), 'utf8');
const versionMatch = changelog.match(/^##\s+(\d+\.\d+\.\d+)\b/m);
if (!versionMatch) throw new Error('Não foi possível encontrar a versão semântica no topo de MAP_CHANGELOG.md');

const buildNumber = process.env.ARENA_BUILD_NUMBER ?? process.env.GITHUB_RUN_NUMBER;
const commitSha = process.env.ARENA_COMMIT_SHA ?? process.env.GITHUB_SHA;
const publishedAt = process.env.ARENA_PUBLISHED_AT ?? new Date().toISOString();
if (!/^\d+$/.test(String(buildNumber ?? '')) || Number(buildNumber) < 1) throw new Error('ARENA_BUILD_NUMBER precisa ser o número positivo da execução de publicação');
if (!/^[a-f\d]{7,40}$/i.test(String(commitSha ?? ''))) throw new Error('ARENA_COMMIT_SHA precisa ser um hash Git válido');
if (!Number.isFinite(Date.parse(publishedAt))) throw new Error('ARENA_PUBLISHED_AT precisa ser uma data ISO válida');

const outputPath = path.resolve(process.argv[2] ?? path.join(root, 'prototype', 'build-info.json'));
const buildInfo = {
  version: versionMatch[1],
  build: Number(buildNumber),
  commit: String(commitSha).slice(0, 7).toLowerCase(),
  publishedAt: new Date(publishedAt).toISOString(),
  timeZone: 'America/Sao_Paulo'
};
fs.mkdirSync(path.dirname(outputPath), {recursive: true});
fs.writeFileSync(outputPath, `${JSON.stringify(buildInfo, null, 2)}\n`, 'utf8');
console.log(`build-info: ${buildInfo.version} #${buildInfo.build} ${buildInfo.commit} ${buildInfo.publishedAt}`);
