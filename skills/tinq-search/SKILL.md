---
name: tinq-search
description: Search the user's Tinq workspace, their company documents, with the Tinq MCP server's search-workspace tool. Use when the user asks about their own documents, policies, projects, customers or anything their team has written down, or says "check Tinq" or "search our docs".
---

# Searching a Tinq workspace

Tinq indexes a team's documents (uploads, Google Drive, Notion, Linear and others) into one
workspace. The Tinq MCP server exposes one tool, `search-workspace`, which searches that workspace.
The workspace is fixed by the connection, so never pass a workspace argument.

## When to search

Search before answering any question that depends on the user's own documents. Don't search for
general knowledge or for code in the open repository.

## How to call it

- `query` (required, 5 to 500 characters): a full question or a specific phrase, such as
  "What did we agree with Acme on renewal pricing?". One topic per query. Split a question with two
  topics into two searches.
- `top_k` (1 to 50): how many passages come back. The server's default is 2, which is often too
  few. Use 8 for a normal question, and 20 or more when the user wants everything on a topic.
- `document_name`: narrows the search to documents whose name contains this text. Case matters.
- `document_internal_ids`: narrows the search to these documents. Use the `document_id` values
  from an earlier result's `sources`.

## Reading the result

The tool returns JSON. Under `data`:

- `results`: the matching passages, best first.
- `context_texts`: the same passages joined into one text.
- `sources`: one entry per document, with its `document_id` and the `pages` the passages came from.

Answer from the passages, and name the documents you used. When `results` is empty, say that Tinq
found nothing for that query. Try one rephrased query before giving up. Never invent an answer.

## Errors

- A 403, or "Make sure the token used has the mcp.read scope": the token is missing, expired or lacks
  `mcp.read`. The user makes a new one in Tinq under their profile menu, **API Tokens**.
- `INTERNAL_ERROR` with no message: usually the workspace id is wrong, or the token's owner
  can't see that workspace.
- "Tool execution failed: ...": usually the workspace has no embedding model. The user adds one in the
  workspace's Settings, **+ Model**.
