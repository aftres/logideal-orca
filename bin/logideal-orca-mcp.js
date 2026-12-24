#!/usr/bin/env node
// LogiDeal Orca plugin MCP launcher.
// Starts the bundled LogiDeal v0.2.8 stdio MCP server with a per-user data directory.
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { startMcp } from '../logideal/src/index.js';
import { registerBtcReadonly } from '../logideal/src/plugins/btc-readonly.js';
import { registerBtcCoinRail } from '../logideal/src/plugins/btc-coin-rail.js';

if (!process.env.LOGIDEAL_NO_BTC) {
  try {
    registerBtcReadonly();
  } catch (e) {
    console.error(`[logideal-orca-mcp] BTC readonly plugin not loaded: ${e.message}`);
  }
  try {
    registerBtcCoinRail();
  } catch (e) {
    console.error(`[logideal-orca-mcp] BTC coin rail plugin not loaded: ${e.message}`);
  }
}

const argv = process.argv.slice(2);
const arg = (name) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
};

const root = arg('data')
  ? resolve(arg('data'))
  : process.env.LOGIDEAL_ORCA_DATA
    ? resolve(process.env.LOGIDEAL_ORCA_DATA)
    : join(homedir(), '.logideal-orca', 'data');

mkdirSync(root, { recursive: true });

startMcp({
  root,
  x402Endpoint: arg('x402-endpoint'),
});
