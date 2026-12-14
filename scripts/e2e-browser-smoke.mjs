#!/usr/bin/env node
import assert from 'node:assert/strict';
import {spawn, spawnSync} from 'node:child_process';
import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {mkdtemp, readFile, rm, stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = process.cwd();
const scriptPath = fileURLToPath(import.meta.url);
const repoRoot = path.resolve(path.dirname(scriptPath), '..');
assert.equal(root, repoRoot, 'execute este teste a partir da raiz do repositório');
assert.equal(typeof WebSocket, 'function', 'este teste requer Node.js com WebSocket nativo (Node 22+)');

const mimeTypes = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.glb', 'model/gltf-binary'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.svg', 'image/svg+xml'],
]);

function findBrowser() {
  const candidates = [process.env.CHROME_BIN, 'chromium', 'chromium-browser', 'google-chrome', 'google-chrome-stable'].filter(Boolean);
  for (const candidate of candidates) {
    if (candidate.includes(path.sep)) {
      try {
        const result = spawnSync(candidate, ['--version'], {encoding: 'utf8'});
        if (result.status === 0) return {path: candidate, version: result.stdout.trim() || result.stderr.trim()};
      } catch {}
      continue;
    }
    const result = spawnSync('which', [candidate], {encoding: 'utf8'});
    if (result.status === 0 && result.stdout.trim()) {
      const browserPath = result.stdout.trim();
      const version = spawnSync(browserPath, ['--version'], {encoding: 'utf8'});
      return {path: browserPath, version: (version.stdout || version.stderr).trim()};
    }
  }
  throw new Error('Chromium/Chrome não encontrado. Instale Chromium ou defina CHROME_BIN.');
}

function startStaticServer() {
  const base = path.resolve(repoRoot);
  const server = createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
      const filePath = path.resolve(base, `.${pathname}`);
      if (filePath !== base && !filePath.startsWith(base + path.sep)) {
        response.writeHead(403).end('Forbidden');
        return;
      }
      const info = await stat(filePath);
      if (!info.isFile()) {
        response.writeHead(404).end('Not Found');
        return;
      }
      response.writeHead(200, {
        'Content-Type': mimeTypes.get(path.extname(filePath).toLowerCase()) || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      createReadStream(filePath).pipe(response);
    } catch {
      response.writeHead(404).end('Not Found');
    }
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const {port} = server.address();
      resolve({server, url: `http://127.0.0.1:${port}/prototype/index.html`});
    });
  });
}

function cdpClient(webSocketUrl) {
  const socket = new WebSocket(webSocketUrl);
  const pending = new Map();
  const events = [];
  let nextId = 0;
  const opened = new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, {once: true});
    socket.addEventListener('error', reject, {once: true});
  });
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const {resolve, reject} = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    } else {
      events.push(message);
    }
  });
  return {
    events,
    async ready() { await opened; },
    send(method, params = {}) {
      const id = ++nextId;
      return new Promise((resolve, reject) => {
        pending.set(id, {resolve, reject});
        socket.send(JSON.stringify({id, method, params}));
      });
    },
    close() { socket.close(); },
  };
}

async function waitFor(description, check, timeoutMs = 30000) {
  const started = Date.now();
  let lastValue;
  while (Date.now() - started < timeoutMs) {
    lastValue = await check();
    if (lastValue) return lastValue;
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error(`timeout aguardando ${description}; último estado=${JSON.stringify(lastValue)}`);
}

const browser = findBrowser();
const report = {
  test: 'Arena browser smoke test',
  startedAt: new Date().toISOString(),
  commit: spawnSync('git', ['rev-parse', '--short', 'HEAD'], {cwd: repoRoot, encoding: 'utf8'}).stdout.trim() || 'desconhecido',
  browser: browser.version,
  viewport: {width: 844, height: 390, deviceScaleFactor: 1, touch: true},
  target: process.env.ARENA_E2E_URL || 'servidor local dos arquivos do checkout',
  steps: [],
  consoleErrors: [],
  uncaughtExceptions: [],
  result: 'running',
};

let serverHandle;
let profile;
let chrome;
let client;
try {
  let pageUrl = process.env.ARENA_E2E_URL;
  if (!pageUrl) {
    serverHandle = await startStaticServer();
    pageUrl = serverHandle.url;
  }

  profile = await mkdtemp(path.join(tmpdir(), 'arena-e2e-chrome-'));
  chrome = spawn(browser.path, [
    '--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu-sandbox',
    '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader',
    '--use-gl=angle', '--use-angle=swiftshader', '--remote-debugging-port=0',
    '--remote-allow-origins=*', `--user-data-dir=${profile}`, '--window-size=844,390',
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--autoplay-policy=no-user-gesture-required',
    'about:blank',
  ], {stdio: ['ignore', 'ignore', 'pipe']});
  let chromeStderr = '';
  chrome.stderr.setEncoding('utf8');
  chrome.stderr.on('data', data => { chromeStderr = (chromeStderr + data).slice(-6000); });

  const activePortFile = path.join(profile, 'DevToolsActivePort');
  await waitFor('porta remota de depuração do Chromium', async () => {
    try { return await readFile(activePortFile, 'utf8'); } catch { return false; }
  }, 15000).catch(error => { throw new Error(`${error.message}\n${chromeStderr}`); });
  const [debugPort] = (await readFile(activePortFile, 'utf8')).trim().split('\n');
  const targets = await waitFor('alvo de página CDP', async () => {
    try {
      const response = await fetch(`http://127.0.0.1:${debugPort}/json/list`);
      const pages = await response.json();
      return pages.find(target => target.type === 'page');
    } catch { return false; }
  }, 10000);
  client = cdpClient(targets.webSocketDebuggerUrl);
  await client.ready();
  await client.send('Page.enable');
  await client.send('Runtime.enable');
  await client.send('Log.enable');
  await client.send('Network.enable');
  await client.send('Emulation.setDeviceMetricsOverride', {width: 844, height: 390, deviceScaleFactor: 1, mobile: true});
  await client.send('Emulation.setTouchEmulationEnabled', {enabled: true, maxTouchPoints: 1});
  await client.send('Page.navigate', {url: pageUrl});

  await waitFor('menu e assets essenciais', async () => {
    const {result} = await client.send('Runtime.evaluate', {
      expression: `(() => { const t=document.querySelector('#trainingBtn'), m=document.querySelector('#mapBtn'); return {ready:!!t&&!t.disabled&&!!m&&!m.disabled, trainingDisabled:t?.disabled, mapDisabled:m?.disabled, menu:!!document.querySelector('#start'), title:document.title}; })()`,
      returnByValue: true,
    });
    return result.value?.ready ? result.value : false;
  }, 90000);
  report.steps.push('carregamento inicial e disponibilidade dos modos');

  const initial = await client.send('Runtime.evaluate', {
    expression: `({menu:getComputedStyle(document.querySelector('#start')).display, training:document.querySelector('#trainingBtn').textContent.trim(), map:document.querySelector('#mapBtn').textContent.trim()})`,
    returnByValue: true,
  });
  assert.notEqual(initial.result.value.menu, 'none', 'menu inicial não está visível');

  await client.send('Runtime.evaluate', {expression: `document.querySelector('#trainingBtn').click()`});
  await waitFor('início do Treinamento', async () => {
    const {result} = await client.send('Runtime.evaluate', {expression: `getComputedStyle(document.querySelector('#start')).display==='none' && !document.body.classList.contains('map-mode')`, returnByValue: true});
    return result.value;
  });
  assert.equal((await client.send('Runtime.evaluate', {expression: `document.querySelector('#enemies').textContent`, returnByValue: true})).result.value, '4', 'Treinamento não iniciou com quatro alvos');
  report.steps.push('menu → Treinamento (quatro alvos)');

  const beforeAmmo = Number((await client.send('Runtime.evaluate', {expression: `document.querySelector('#mag').textContent`, returnByValue: true})).result.value);
  const fireBounds = (await client.send('Runtime.evaluate', {expression: `(() => {const r=document.querySelector('#fire').getBoundingClientRect();return{x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)}})()`, returnByValue: true})).result.value;
  await client.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{...fireBounds, radiusX: 3, radiusY: 3, force: 1, id: 1}]});
  await client.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
  await waitFor('consumo de uma munição pelo controle touch', async () => {
    const {result} = await client.send('Runtime.evaluate', {expression: `Number(document.querySelector('#mag').textContent)`, returnByValue: true});
    return result.value === beforeAmmo - 1;
  }, 5000);
  report.steps.push('toque em Disparo consome uma munição');

  await client.send('Runtime.evaluate', {expression: `document.querySelector('#restart').click()`});
  await waitFor('retorno do Treinamento ao menu', async () => {
    const {result} = await client.send('Runtime.evaluate', {expression: `getComputedStyle(document.querySelector('#start')).display!=='none'`, returnByValue: true});
    return result.value;
  });
  report.steps.push('reset do Treinamento retorna ao menu');

  await client.send('Runtime.evaluate', {expression: `document.querySelector('#mapBtn').click()`});
  await waitFor('início do Mapa', async () => {
    const {result} = await client.send('Runtime.evaluate', {expression: `document.body.classList.contains('map-mode') && getComputedStyle(document.querySelector('#mapHud')).display!=='none'`, returnByValue: true});
    return result.value;
  }, 30000);
  const mapText = (await client.send('Runtime.evaluate', {expression: `document.querySelector('#brand').textContent`, returnByValue: true})).result.value;
  assert.match(mapText, /ILHA DE VÁRZEA/, 'modo Mapa não atualizou a identificação da ilha');
  report.steps.push('menu → Mapa e HUD do minimapa');

  await client.send('Runtime.evaluate', {expression: `document.querySelector('#mapHud').click()`});
  await waitFor('abertura do mapa ampliado', async () => {
    const {result} = await client.send('Runtime.evaluate', {expression: `document.querySelector('#mapOverlay').classList.contains('open')`, returnByValue: true});
    return result.value;
  });
  await client.send('Runtime.evaluate', {expression: `document.querySelector('#mapClose').click()`});
  await waitFor('fechamento do mapa ampliado', async () => {
    const {result} = await client.send('Runtime.evaluate', {expression: `!document.querySelector('#mapOverlay').classList.contains('open')`, returnByValue: true});
    return result.value;
  });
  report.steps.push('abrir e fechar mapa ampliado');

  await new Promise(resolve => setTimeout(resolve, 500));
  for (const event of client.events) {
    if (event.method === 'Runtime.exceptionThrown') report.uncaughtExceptions.push(event.params.exceptionDetails?.text || 'uncaught exception');
    if (event.method === 'Log.entryAdded' && event.params.entry.level === 'error') report.consoleErrors.push(event.params.entry.text);
  }
  assert.deepEqual(report.uncaughtExceptions, [], 'exceções JavaScript não tratadas');
  assert.deepEqual(report.consoleErrors, [], 'erros no console do navegador');
  report.result = 'PASS';
} catch (error) {
  report.result = 'FAIL';
  report.error = error.stack || String(error);
  if (client) {
    for (const event of client.events) {
      if (event.method === 'Runtime.exceptionThrown') report.uncaughtExceptions.push(event.params.exceptionDetails?.text || 'uncaught exception');
      if (event.method === 'Log.entryAdded' && event.params.entry.level === 'error') report.consoleErrors.push(event.params.entry.text);
    }
  }
  throw error;
} finally {
  report.finishedAt = new Date().toISOString();
  client?.close();
  if (chrome && chrome.exitCode === null) {
    const exited = new Promise(resolve => chrome.once('exit', resolve));
    chrome.kill('SIGTERM');
    const closed = await Promise.race([exited.then(() => true), new Promise(resolve => setTimeout(() => resolve(false), 5000))]);
    if (!closed && chrome.exitCode === null) {
      const killed = new Promise(resolve => chrome.once('exit', resolve));
      chrome.kill('SIGKILL');
      await killed;
    }
  }
  if (profile) await rm(profile, {recursive: true, force: true, maxRetries: 5, retryDelay: 250});
  if (serverHandle) await new Promise(resolve => serverHandle.server.close(resolve));
  const reportPath = process.env.ARENA_E2E_REPORT;
  if (reportPath) {
    const absoluteReportPath = path.resolve(reportPath);
    const {mkdir, writeFile} = await import('node:fs/promises');
    await mkdir(path.dirname(absoluteReportPath), {recursive: true});
    await writeFile(absoluteReportPath, JSON.stringify(report, null, 2) + '\n');
  }
  console.log(JSON.stringify(report, null, 2));
}
