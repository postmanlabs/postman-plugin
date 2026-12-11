# MCP and LLM request files

These files live in a v3 collection under `postman/collections/`. The layout,
YAML and naming rules, lint, and the auth, body and script shapes shared with
HTTP are in **postman:verify-an-api-change**'s collection file reference.
Prefer `postman collection request add --type <type>` and
`postman collection request update` to writing these files by hand.

`$kind` is required. `mcp-request` also requires `transport`. On `llm-request` it is the only required field. Only `*.request.yaml` files are discovered
as requests; the right fields in a differently named file don't make it
runnable. HTTP settings don't apply to other protocols. `id`, `name`,
`description` and `order` are available on every kind and omitted below.
Structural validity doesn't show that the configured server is reachable.

## `mcp-request`

Requires `$kind` **and** `transport`, which selects the legal keys. Common to both:
`message`, `auth`, `scripts`.

`scripts` entries have `type` `beforeConnect`, `afterConnect`, `afterResponse` or
`afterDisconnect`; a collection or folder definition prefixes them `mcp:`
(`mcp:beforeConnect`, …).

| `transport` | Its keys | `settings` |
|---|---|---|
| `stdio` | `command`, `env` (a map, or `{key, value}` array entries) | `version`, `requestTimeout` |
| `sse` | `url`, `headers` | `version`, `requestTimeout`, `strictSSL`, `sessionTimeout` |

There are no other transports. A key from the other transport, such as `url` on a
`stdio` request, is dropped on read. `settings.version` is `auto`, `legacy` or
`2026-07-28`. `message` is a JSON-RPC envelope as a **string**; `{{variables}}`
interpolate inside it.

Script behaviour, verified on CLI 1.93.1 ([SKILL.md](../SKILL.md) covers writing the tests):

- `afterResponse` runs for `tools/call`, `prompts/get` and `resources/read` only. It does **not** run
  for `tools/list`, `prompts/list` or `resources/list`; assert on those in `afterConnect`.
- A tool failure is `pm.response.result.isError: true`. An unknown prompt or resource is a protocol
  failure instead: `pm.response.error` is `{kind: "protocol", code, message}` and there is no `result`.
- `afterConnect` also sees the resolved `env` in `pm.request`, credentials included. Do not log it.
- Lint does not check a script's `type` and reports no unknown field on an `mcp-request`.
- `postman collection run` refuses a stdio request unless given `--allow-stdio`, and cannot read
  Postman Vault references; supply real values through an environment file kept out of git.

```yaml
$kind: mcp-request
transport: stdio           # command + env; no url
command: uvx some-mcp-server
env:
  - key: API_KEY
    value: '{{KEY}}'
message: |-
  {"method": "tools/call", "params": {"name": "do_thing", "arguments": {}}}
order: 1000
```

```yaml
$kind: mcp-request
transport: sse             # url + headers; no command
url: https://mcp.example.com/sse
headers:
  - key: Authorization
    value: 'Bearer {{KEY}}'
message: |-
  {"method": "tools/list"}
```

## `llm-request`

`url`, `config`, `userPrompts`, `systemPrompts`, `mcpConfig`, `enabledTools`,
`clientTools`, `auth`, `settings`.

`config` takes `model` and `provider`, both required free-form strings. Schema
validation does not establish that the configured provider or model is available at
run time.

Prompt entries are `{id, value, timestamp, active, contentType}`. The content
format is expressed by `contentType` (`text`, `image`, `audio`, `video`, `postman_json`,
`json`, `xml`, `html`, `binary` or `hexdump`); `type` is not a prompt-entry field.
`timestamp` is numeric, and `active` is boolean.

`mcpConfig` is a **string containing a JSON array**, not nested YAML and not
`mcp.json`'s `mcpServers` object. `clientTools`, for tools the model may call with no
MCP server behind them, is `[{id, tools: [{id}]}]`.

For example, a prompt and a stdio MCP tool configuration use different scalar
shapes within the same request:

```yaml
userPrompts:
  - id: '1'
    value: Summarise the last 10 orders
    timestamp: 1758412800000
    active: true
    contentType: text
mcpConfig: |-
  [
    {
      "name": "orders",
      "config": {"command": "uvx", "args": ["orders-mcp-server"]},
      "enabled": true,
      "disabledTools": []
    }
  ]
```

`settings`: `temperature`, `maxToken`, `maxSteps`, `topP`, `topK`, `seed`,
`presencePenalty`, `frequencyPenalty`, `repetitionPenalty`, `contextWindow`,
`streamResponse`, `streamTools`, `responseFormatJSON`. If a tool chain stops early,
distinguish a step limit from a tool or provider failure before changing `maxSteps`;
the limit also bounds execution cost and duration.

MCP and LLM requests have no example kind.
