#!/usr/bin/env node
// Writes every client's config from tinq.json. `node scripts/build.mjs --check` fails when a
// generated file differs from what tinq.json gives, so CI catches a hand edit or a forgotten build.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tinq = JSON.parse(readFileSync(join(root, 'tinq.json'), 'utf8'));
const { mcp, settings } = tinq;

const fill = (template, value) => template.replace(/\{(\w+)\}/g, (_, key) => {
  if (!settings[key]) throw new Error(`tinq.json uses {${key}}, which settings doesn't declare`);
  return value(key, settings[key]);
});
const json = (data) => `${JSON.stringify(data, null, 2)}\n`;
const fence = (lang, body) => `\`\`\`${lang}\n${body.trimEnd()}\n\`\`\``;

/** The endpoint for clients that take pasted values: the default URL, placeholders for the rest. */
const pasted = (key, s) => s.default ?? s.placeholder;
const server = (value) => ({ url: fill(mcp.url, value), headers: Object.fromEntries(Object.entries(mcp.headers).map(([k, v]) => [k, fill(v, value)])) });

// --- Claude Code: a plugin whose settings Claude Code asks for when it is turned on. ---
const claude = server((key) => `\${user_config.${key}}`);
const files = {
  '.claude-plugin/plugin.json': json({
    name: tinq.name,
    version: tinq.version,
    description: tinq.description,
    author: { name: tinq.author },
    repository: `https://github.com/${tinq.repository}`,
    license: 'MIT',
    userConfig: Object.fromEntries(Object.entries(settings).map(([key, s]) => [key, {
      type: 'string',
      title: s.title,
      description: s.description,
      ...(s.secret && { sensitive: true }),
      ...(s.default ? { default: s.default } : { required: true }),
    }])),
  }),
  '.claude-plugin/marketplace.json': json({
    name: tinq.name,
    description: `${tinq.title} plugins for Claude Code.`,
    owner: { name: tinq.author },
    plugins: [{ name: tinq.name, source: './', description: tinq.description }],
  }),
  '.mcp.json': json({ mcpServers: { [tinq.name]: { type: 'http', ...claude } } }),
};

// --- Snippets for the README, one per client. ---
const vscodeInput = (key) => `${tinq.name}-${key.replaceAll('_', '-')}`;
const vscode = server((key, s) => (s.default ? s.default : `\${input:${vscodeInput(key)}}`));
const vscodeConfig = {
  inputs: Object.entries(settings).filter(([, s]) => !s.default).map(([key, s]) => ({
    type: 'promptString', id: vscodeInput(key), description: `${tinq.title} ${s.title}`, ...(s.secret && { password: true }),
  })),
  servers: { [tinq.name]: { type: 'http', ...vscode } },
};

// Codex reads the bearer token from an environment variable, so it never sits in config.toml.
const bearer = Object.entries(mcp.headers).find(([k, v]) => k.toLowerCase() === 'authorization' && /^Bearer \{\w+\}$/.test(v));
if (!bearer) throw new Error('Codex needs the token as an Authorization: Bearer {setting} header');
const tokenKey = bearer[1].slice(8, -1);
const codex = [
  `[mcp_servers.${tinq.name}]`,
  `url = "${fill(mcp.url, pasted)}"`,
  `bearer_token_env_var = "${settings[tokenKey].env}"`,
].join('\n');

const pastedServer = server(pasted);
const snippets = {
  'claude-code': fence('', `/plugin install ${tinq.name} --marketplace ${tinq.repository}`),
  vscode: fence('json', JSON.stringify(vscodeConfig, null, 2)),
  'vscode-command': fence('bash', `code --add-mcp '${JSON.stringify({ name: tinq.name, ...vscodeConfig.servers[tinq.name], inputs: vscodeConfig.inputs })}'`),
  codex: fence('toml', codex),
  cursor: fence('json', JSON.stringify({ mcpServers: { [tinq.name]: pastedServer } }, null, 2)),
  windsurf: fence('json', JSON.stringify({ mcpServers: { [tinq.name]: { serverUrl: pastedServer.url, headers: pastedServer.headers } } }, null, 2)),
  connector: [
    `- **Remote MCP server URL:** \`${pastedServer.url}\``,
    ...Object.entries(pastedServer.headers).map(([k, v]) => `- **Request header:** \`${k}\` with the value \`${v}\``),
  ].join('\n'),
};

// The README is written by hand, except between `<!-- tinq:NAME -->` and `<!-- /tinq:NAME -->`.
const readmePath = join(root, 'README.md');
let readme = readFileSync(readmePath, 'utf8');
for (const [name, body] of Object.entries(snippets)) {
  const block = new RegExp(`(<!-- tinq:${name} -->)[\\s\\S]*?(<!-- /tinq:${name} -->)`);
  if (!block.test(readme)) throw new Error(`README.md has no <!-- tinq:${name} --> block`);
  readme = readme.replace(block, (_, open, close) => `${open}\n${body}\n${close}`);
}
files['README.md'] = readme;

const check = process.argv.includes('--check');
const stale = [];
for (const [path, content] of Object.entries(files)) {
  const full = join(root, path);
  const current = existsSync(full) ? readFileSync(full, 'utf8') : null;
  if (current === content) continue;
  if (check) stale.push(path);
  else {
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
    console.log(`wrote ${path}`);
  }
}
if (stale.length) {
  console.error(`Out of date with tinq.json: ${stale.join(', ')}. Run node scripts/build.mjs.`);
  process.exit(1);
}
