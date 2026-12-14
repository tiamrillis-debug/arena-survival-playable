#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const root=path.resolve(new URL('.',import.meta.url).pathname,'..');
const files=['prototype/index.html','prototype/local-save.js','prototype/island-map.js','prototype/region-architecture.js'];
const result={commit:'unknown',generatedAt:new Date().toISOString(),files:{},jsonBytes:0};
for(const relative of files){const absolute=path.join(root,relative);const stat=fs.statSync(absolute);result.files[relative]={bytes:stat.size};}
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{const p=path.join(dir,entry.name);return entry.isDirectory()?walk(p):entry.name.endsWith('.json')?[p]:[]});
for(const file of walk(path.join(root,'prototype','data'))){result.jsonBytes+=fs.statSync(file).size}
try{result.commit=execFileSync('git',['rev-parse','--short','HEAD'],{cwd:root,encoding:'utf8'}).trim()}catch{}
console.log(JSON.stringify(result,null,2));
