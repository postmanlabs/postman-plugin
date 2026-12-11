---
name: test-mcp-servers
description: Use when checking, debugging or writing tests for an MCP server, local (stdio) or remote (HTTP), whoever built it, including tool calls that fail, OAuth sign-in, and keeping tools working in CI. Tests tools against their declared schemas and descriptions, which are what calling agents rely on, and keeps "the server answered", "the tool succeeded" and "the assertions passed" apart. Use for requests such as "does my MCP server work", "why does this tool call fail" or "make sure these tools keep working".
---

# Test MCP servers

An agent calls an MCP tool using only its name, description and input schema.
Test the server against those. A test copied from the output the tool just
returned only shows the server agrees with itself.

1. **Inspect what it advertises:** capabilities, tools, resources and
   prompts. Check that each tool's description and schema are enough to call
   it correctly.
2. **Call each tool with valid input** from its schema, and check the result
   against its `outputSchema` or description.
3. **Call it with bad input** and check it fails with a useful error, not a
   crash or a silent success.
4. **Keep three results apart:** the server answered, the tool succeeded
   (`isError` is false) and the assertions passed. A tool error comes back
   as a successful MCP response with `isError: true`.
5. **Chain calls when tools depend on each other,** such as create, act on the
   returned id, then check. Remember that each new session may lose server
   state.

## With Postman

- `postman mcp inspect`, `postman mcp tools list` and
  `postman mcp tools call` connect to one server, do one thing and exit.
  Target a URL with `--url`, or a local server with `--allow-stdio -- <cmd>`.
  `postman mcp --help` has targets, credential order and exit codes.
  `postman mcp login` handles OAuth in a browser, so it doesn't work in CI.
- `tools call` blocks some schema-invalid input before sending (exit 2). To
  test how the server handles bad input, save the call as a request, whose
  message is sent as written.
- An `inspect` exit code of 4 means one list method failed, often an
  optional one. The rest may be fine.
- **Saved checks.** `postman collection request add --type mcp` saves a call,
  and `postman collection run` repeats it locally and in CI. Scripts run at
  `beforeConnect` (auth), `afterConnect` (server checks), `afterResponse`
  (tool checks, including `isError`) and `afterDisconnect` (cleanup). A
  collection run doesn't fail on `isError` by itself, so every success check
  asserts it. Fields and verified script behavior are in
  [reference/mcp-request-files.md](reference/mcp-request-files.md).
- Sampling and elicitation requests are declined, because a one-shot client
  can't answer them.

## Verification

Report the server and transport, the tools tested with valid and invalid
input, the results, and the assertions passed. Name tools or capabilities you
didn't test.
