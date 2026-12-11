# WebSocket and Socket.IO request files

These files live in a v3 collection under `postman/collections/`. The layout,
YAML and naming rules, lint, and the auth, body and script shapes shared with
HTTP are in **postman:verify-an-api-change**'s collection file reference.
Prefer `postman collection request add --type <type>` and
`postman collection request update` to writing these files by hand.

`$kind` is required. It is the only required field, so a half-written request can pass lint without being executable. Only `*.request.yaml` files are discovered
as requests; the right fields in a differently named file don't make it
runnable. HTTP settings don't apply to other protocols. `id`, `name`,
`description` and `order` are available on every kind and omitted below.
Structural validity doesn't show that the configured server is reachable.

`postman collection run` skips these request kinds as unsupported (measured on CLI 1.97.0). They run in the Postman app.

## `websocket-request`

`url`, `headers`, `queryParams`, `messages`, `examples`, `settings`.

`messages` and `examples` are **strings** — relative paths to directories, not arrays.
An array fails with `Invalid input: expected string, received array`.

`settings`: `handshakeTimeout`, `retryCount`, `maxPayload`, `retryDelay`, `strictSSL`.

## `socket.io-request`

`url`, `headers`, `queryParams`, `events`, `messages`, `examples`, `settings`.

```yaml
events:
  - name: chat:message
    subscribeOnConnect: true
    description: Inbound chat traffic
```

`settings`: `version` (the **strings** `'2'`, `'3'`, `'4'`), `path`,
`handshakeTimeout`, `retryCount`, `retryDelay`, `strictSSL`. Bare `version: 4` is
rejected — `Invalid option: expected one of "2"|"3"|"4" (path: /settings/version)`.

## Messages

A `messages` value is a path to a directory of `*.message.yaml` files. Each kind
has its own required fields.

```yaml
$kind: websocket-message      # requires content + contentType
content: '{"op":"subscribe"}'
contentType: json             # text | json | xml | html | hex | base64
```

```yaml
$kind: socket.io-message      # requires eventName + at least one args entry
                              # arg contentType: text | json | hex | base64
eventName: chat:message
acknowledgement: true
args:
  - content: '{"text":"hi"}'
    contentType: json
```

## Examples

Examples live in `.resources/<request-name>.resources/examples/*.example.yaml`, with
`$kind` `websocket-example` or `socket.io-example`. Every example kind requires `response`. An `*-example` kind is
rejected in a `*.request.yaml`, and a `*-request` kind is rejected in a `*.example.yaml`.
