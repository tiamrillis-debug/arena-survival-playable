#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const root=path.resolve(new URL('.',import.meta.url).pathname,'..');
const tracked=execFileSync('git',['ls-files'],{cwd:root,encoding:'utf8'}).trim().split('\n').filter(Boolean);
const forbidden=tracked.filter(file=>/(^|\/)(\.env($|\.)|.*\.(pem|key|p12|keystore)$|credentials|secrets?)(\/|$)/i.test(file));
if(forbidden.length) throw new Error(`arquivos sensíveis rastreados: ${forbidden.join(', ')}`);
for(const required of ['README.md','MAP_CHANGELOG.md','scripts/validate-prototype.mjs','scripts/benchmark-static.mjs']) if(!fs.existsSync(path.join(root,required))) throw new Error(`arquivo obrigatório ausente: ${required}`);
const privateDocs=tracked.filter(file=>file.startsWith('docs/PLANOS/'));
if(path.basename(root)==='arena-survival-playable' && privateDocs.length) throw new Error(`documentação privada exposta no espelho: ${privateDocs.join(', ')}`);
console.log(JSON.stringify({commit:execFileSync('git',['rev-parse','--short','HEAD'],{cwd:root,encoding:'utf8'}).trim(),trackedFiles:tracked.length,privatePlanFiles:privateDocs.length,forbiddenFiles:0},null,2));
