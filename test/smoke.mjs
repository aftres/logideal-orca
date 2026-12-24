import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'logideal-orca-test-'));
const child = spawn(process.execPath, [path.join(root, 'bin', 'logideal-orca-mcp.js'), '--data', dataDir], {
  cwd: os.tmpdir(),
  env: { ...process.env, LOGIDEAL_NO_BTC: '1' },
  stdio: ['pipe', 'pipe', 'pipe'],
});

let buf = '';
const pending = new Map();
child.stdout.setEncoding('utf8');
child.stdout.on('data', (chunk) => {
  buf += chunk;
  let idx;
  while ((idx = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, idx).trim();
    buf = buf.slice(idx + 1);
    if (!line) continue;
    let msg;
    try { msg = JSON.parse(line); } catch { continue; }
    if (msg.id !== undefined && pending.has(String(msg.id))) {
      pending.get(String(msg.id))(msg);
      pending.delete(String(msg.id));
    }
  }
});
let stderr = '';
child.stderr.setEncoding('utf8');
child.stderr.on('data', (c) => { stderr += c; });

function request(id, method, params = {}) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`timeout waiting for ${method}; stderr=${stderr}`)), 10000);
    pending.set(String(id), (msg) => {
      clearTimeout(timer);
      if (msg.error) reject(new Error(`${method} error: ${JSON.stringify(msg.error)}`));
      else resolve(msg.result);
    });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
}

try {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'orca-plugin.json'), 'utf8'));
  if (manifest.manifestVersion !== 2) throw new Error('manifestVersion must be 2');
  if (manifest.execution !== 'declarative') throw new Error('execution must be declarative');
  if (manifest.engines?.orca !== '>=1.4.276') throw new Error('engines.orca must be >=1.4.276');
  const server = manifest.contributes?.mcpServers?.[0];
  if (!server || server.name !== 'logideal' || server.command !== 'npx') throw new Error('mcpServers entry is invalid');
  if (!Array.isArray(server.args) || !server.args.some((a) => a.includes('logideal-orca-mcp'))) throw new Error('mcpServers args must invoke logideal-orca-mcp');

  const init = await request(1, 'initialize', {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'logideal-orca-smoke', version: '0.1.0' },
  });
  if (!init || !init.serverInfo) throw new Error('initialize returned no serverInfo');
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');

  const tools = await request(2, 'tools/list');
  if (!Array.isArray(tools.tools)) throw new Error('tools/list returned no tools array');
  if (tools.tools.length !== 25) throw new Error(`expected 25 tools, got ${tools.tools.length}`);
  const names = tools.tools.map((t) => t.name);
  if (!names.includes('logideal_health')) throw new Error('logideal_health tool is missing');

  const health = await request(3, 'tools/call', { name: 'logideal_health', arguments: {} });
  const text = health?.content?.[0]?.text || '';
  if (!transportOk(text)) throw new Error(`logideal_health did not report ok: ${text.slice(0, 300)}`);

  console.log(JSON.stringify({
    ok: true,
    manifest: { id: manifest.id, execution: manifest.execution, engines: manifest.engines, mcpServer: server },
    serverInfo: init.serverInfo,
    toolCount: tools.tools.length,
    sampleTools: names.slice(0, 5),
    health: text.slice(0, 160),
  }, null, 2));
} finally {
  child.kill();
  try { fs.rmSync(dataDir, { recursive: true, force: true }); } catch {}
}

function transportOk(text) {
  try {
    const j = JSON.parse(text);
    return j.ok === true;
  } catch {
    return false;
  }
}
