# LogiDeal for Orca

Orca plugin prototype that offers the local LogiDeal MCP server (25 tools) to Orca agents.

## Status

Local prototype, **not published yet**. Not tested inside the Orca app itself; the MCP server handshake and tool list are tested directly.

Public release requires creating the GitHub repository, committing and pushing `v0.1.0`, tagging that commit, and adding the `orca-plugin` topic. Then check the directory listing at `https://orca.dev/plugins/aftres/logideal-orca`.

## What it does

`orca-plugin.json` uses `contributes.mcpServers` (Orca `>= 1.4.276`) with `execution: "declarative"` to offer one local stdio MCP server named `logideal`.

The server starts the bundled LogiDeal v0.2.8 core and exposes its 25 MCP tools. It uses a per-user data directory:

- default: `~/.logideal-orca/data`
- override: pass `--data <dir>` or set `LOGIDEAL_ORCA_DATA`

The manifest starts it with:

```sh
npx -y --package=github:aftres/logideal-orca#v0.1.0 logideal-orca-mcp
```

That requires Orca's host to have `node`/`npx` available. The launcher is fetched from the same repository and tag, so the manifest keeps the tag reference; push a new tag/version for changes.

## Local use

Requires Node.js 18+.

```sh
node test/smoke.mjs
node bin/logideal-orca-mcp.js --data ./data
```

For local development in Orca, point the manifest's `command`/`args` at an absolute path to `bin/logideal-orca-mcp.js` (for example `node` + `/abs/path/bin/logideal-orca-mcp.js`), then use Orca's plugin development flow (`orca plugin dev watch .`). Keep the absolute path out of the published manifest.

## Safety and boundaries

- The plugin adds no remote MCP server, headers, or secrets. It starts the bundled local LogiDeal MCP server with a local data directory.
- Some LogiDeal tools can contact configured endpoints when invoked (for example relay/transport, optional BTC read-only helpers, or a configured AI adjudicator). Review the tool you call before using it.
- The data directory stores local wallet key material. Keep it private and back it up deliberately.
- The plugin is AGPL-3.0-only. The `logideal/` directory is an unmodified subset of LogiDeal v0.2.8 (`src/`, `schema/`, `package.json`), from <https://github.com/aftres/logideal>.
- LogiDeal is an early local-first prototype, not a mainnet bank; receipts and proofs do not prove on-chain settlement or real-world delivery.

## Files

- `orca-plugin.json` — Orca plugin manifest (format 2)
- `bin/logideal-orca-mcp.js` — stdio MCP launcher
- `logideal/` — bundled LogiDeal v0.2.8 core
- `test/smoke.mjs` — manifest and MCP handshake smoke test
