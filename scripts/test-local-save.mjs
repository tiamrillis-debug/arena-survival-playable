#!/usr/bin/env node
import assert from 'node:assert/strict';
import {createLocalSave, SAVE_KEY, SAVE_BACKUP_KEY} from '../prototype/local-save.js';
const data=new Map();
const storage={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,String(value)),removeItem:key=>data.delete(key)};
const first=createLocalSave(storage);first.load();first.update(state=>{state.player.inventory.ammoReserve=37});
const second=createLocalSave(storage);second.load();second.update(state=>{state.player.inventory.ammoReserve=42});
assert.equal(data.has(SAVE_BACKUP_KEY),true,'backup não foi criado');
data.set(SAVE_KEY,'{corrompido');
assert.equal(createLocalSave(storage).load().player.inventory.ammoReserve,37,'backup não restaurou o estado anterior');
data.set(SAVE_BACKUP_KEY,'{corrompido');
assert.equal(createLocalSave(storage).load().player.inventory.ammoReserve,20,'fallback novo não foi aplicado');
console.log('test-local-save: PASS');

const scheduled=createLocalSave(storage); scheduled.load(); scheduled.update(state=>{state.player.inventory.ammoReserve=51}); scheduled.schedulePersist(5); scheduled.schedulePersist(5); assert.equal(scheduled.flush(),true,'flush do autosave falhou'); assert.equal(createLocalSave(storage).load().player.inventory.ammoReserve,51,'autosave não persistiu estado'); scheduled.dispose();
const unavailable=createLocalSave(null); assert.equal(unavailable.persist(),false,'storage indisponível deveria falhar'); assert.equal(unavailable.lastPersistOk(),false,'falha de persistência não foi registrada');
