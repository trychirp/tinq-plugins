# Tinq for AI clients

Connect Claude, Codex, VS Code, Cursor, Windsurf and other AI clients to
[Tinq](https://app.tinq.ai), so they can search the documents in your Tinq workspace.

Tinq runs an [MCP](https://modelcontextprotocol.io) server with one tool, `search-workspace`. This
repo holds the setup for each client, and a skill that teaches an agent when and how to search.

## Before you start

ChatGPT needs neither of the two things below: it signs you in to Tinq instead (see
[ChatGPT](#chatgpt)). Every other client here needs two things from Tinq:

1. **An API token.** In Tinq, open your profile menu, then **API Tokens**. Create a token with the
   `mcp.read` permission and copy it. Tinq shows it only once.
2. **Your workspace id.** Open the workspace in Tinq. The id is the last part of the address, such as
   `18630fe0-73e6-41c1-abe3-e79e76f80ac1`.

Search finds results only after the workspace has an embedding model (the workspace's Settings,
**+ Model**) and some indexed documents.

Keep the token out of any file you commit. Each section below says where the client keeps it.

## Claude Code

Install the plugin. It adds the MCP server and the `tinq-search` skill.

<!-- tinq:claude-code -->
```
/plugin install tinq --marketplace trychirp/tinq-plugins
```
<!-- /tinq:claude-code -->

Claude Code asks for the token and the workspace id, and keeps the token in your system keychain.
Change them later with `claude plugin configure tinq@tinq`. Check the connection with `/mcp`.

## Claude Desktop and claude.ai

In **Settings**, **Connectors**, choose **Add custom connector**, then **API key** for sign-in, and
enter:

<!-- tinq:connector -->
- **Remote MCP server URL:** `https://app.tinq.ai/mcp?workspace=YOUR_WORKSPACE_ID`
- **Request header:** `Authorization` with the value `Bearer YOUR_API_TOKEN`
<!-- /tinq:connector -->

Replace the placeholders with your workspace id and token. On a Team or Enterprise plan, an owner
adds the connector once for everyone, and everyone then searches with that owner's token.

## Codex

Add this to `~/.codex/config.toml`, with your workspace id in place of the placeholder:

<!-- tinq:codex -->
```toml
[mcp_servers.tinq]
url = "https://app.tinq.ai/mcp?workspace=YOUR_WORKSPACE_ID"
bearer_token_env_var = "TINQ_API_TOKEN"
```
<!-- /tinq:codex -->

Codex reads the token from the `TINQ_API_TOKEN` environment variable, so put
`export TINQ_API_TOKEN=...` in your shell profile instead of in the file.

## VS Code and GitHub Copilot

Run this, or add the JSON below to your user `mcp.json` (**MCP: Open User Configuration**):

<!-- tinq:vscode-command -->
```bash
code --add-mcp '{"name":"tinq","type":"http","url":"https://app.tinq.ai/mcp?workspace=${input:tinq-workspace}","headers":{"Authorization":"Bearer ${input:tinq-api-token}"},"inputs":[{"type":"promptString","id":"tinq-api-token","description":"Tinq API token","password":true},{"type":"promptString","id":"tinq-workspace","description":"Tinq Workspace id"}]}'
```
<!-- /tinq:vscode-command -->

<!-- tinq:vscode -->
```json
{
  "inputs": [
    {
      "type": "promptString",
      "id": "tinq-api-token",
      "description": "Tinq API token",
      "password": true
    },
    {
      "type": "promptString",
      "id": "tinq-workspace",
      "description": "Tinq Workspace id"
    }
  ],
  "servers": {
    "tinq": {
      "type": "http",
      "url": "https://app.tinq.ai/mcp?workspace=${input:tinq-workspace}",
      "headers": {
        "Authorization": "Bearer ${input:tinq-api-token}"
      }
    }
  }
}
```
<!-- /tinq:vscode -->

VS Code asks for the token and the workspace id the first time the server starts, and stores them
securely.

## Cursor

Add this to `~/.cursor/mcp.json`, with your workspace id and token in place of the placeholders:

<!-- tinq:cursor -->
```json
{
  "mcpServers": {
    "tinq": {
      "url": "https://app.tinq.ai/mcp?workspace=YOUR_WORKSPACE_ID",
      "headers": {
        "Authorization": "Bearer YOUR_API_TOKEN"
      }
    }
  }
}
```
<!-- /tinq:cursor -->

Use the file in your home folder, not a project's `.cursor/mcp.json`, so the token never ends up in
a repository.

## Windsurf

Add this to `~/.codeium/windsurf/mcp_config.json`, with your workspace id and token in place of the
placeholders:

<!-- tinq:windsurf -->
```json
{
  "mcpServers": {
    "tinq": {
      "serverUrl": "https://app.tinq.ai/mcp?workspace=YOUR_WORKSPACE_ID",
      "headers": {
        "Authorization": "Bearer YOUR_API_TOKEN"
      }
    }
  }
}
```
<!-- /tinq:windsurf -->

## ChatGPT

ChatGPT signs you in to Tinq, so you don't need an API token or a workspace id. Custom MCP servers
are on ChatGPT Business, Enterprise and Edu, on the web. On Business an admin or owner adds the
server. On Enterprise and Edu, admins can also let chosen members add one.

1. In ChatGPT, open **Plugins**, select the plus button, then **Add custom MCP server**.
2. Name it `Tinq`. Under **Connection**, enter the server URL:

   ```
   https://app.tinq.ai/mcp
   ```

3. Under authentication, choose **OAuth**. ChatGPT registers itself with Tinq, so there's no client
   id or secret to enter.
4. Check **I understand and want to continue**, then select **Create as a plugin**, and install it.
5. ChatGPT opens Tinq in your browser. Sign in if you aren't already, pick the workspace ChatGPT may
   search, and select **Allow**.

To search, type `@` in the prompt box and choose Tinq. ChatGPT asks you to confirm each search. You
can have it remember your answer for the rest of the conversation.

Each person who uses the plugin signs in with their own Tinq account and picks one of their own
workspaces. To search a different workspace, remove the plugin and add it again.

## The skill

[`skills/tinq-search`](skills/tinq-search/SKILL.md) tells an agent when to search Tinq, how to
write the query, and how to read the result. The Claude Code plugin installs it. Clients that read
[Agent Skills](https://agentskills.io) (Codex, Cursor, GitHub Copilot and others) load it from
`~/.agents/skills`:

```bash
git clone https://github.com/trychirp/tinq-plugins && mkdir -p ~/.agents/skills && cp -R tinq-plugins/skills/tinq-search ~/.agents/skills/
```

## Changing this repo

`tinq.json` is the one place that describes the server and its settings. `scripts/build.mjs`
writes the Claude Code plugin files and the config blocks in this README from it:

```bash
node scripts/build.mjs
```

Edit `tinq.json` or the prose here, never a generated file or block. CI runs
`node scripts/build.mjs --check` and fails when they differ. Bump `version` in `tinq.json` when the
plugin changes, so Claude Code offers the update.
