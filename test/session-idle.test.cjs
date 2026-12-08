'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { spawn } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const HEADERS = { 'content-type': 'application/json', accept: 'application/json, text/event-stream' };
const INIT = {
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '1' } },
};

test('a session left idle is closed', async (t) => {
  const port = 20000 + Math.floor(Math.random() * 20000);
  const server = spawn(process.execPath, [...['dist/index.js'], '--transport', 'http', '--port', String(port)], {
    cwd: ROOT,
    env: { ...process.env, SESSION_IDLE_MS: '200', DOUGH_API_URL: 'http://127.0.0.1:9', DOUGH_API_KEY: 'test' },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  t.after(() => server.kill());
  await new Promise((r) => server.stderr.once('data', r));

  const url = `http://127.0.0.1:${port}/mcp`;
  const init = await fetch(url, { method: 'POST', headers: HEADERS, body: JSON.stringify(INIT) });
  const session = init.headers.get('mcp-session-id');
  assert.ok(session);
  await init.text();

  await new Promise((r) => setTimeout(r, 1500));
  const ping = await fetch(url, {
    method: 'POST',
    headers: { ...HEADERS, 'mcp-session-id': session, 'mcp-protocol-version': '2025-03-26' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'ping' }),
  });
  await ping.text();
  assert.strictEqual(ping.status, 404);
});
