# gRPC request files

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

## `grpc-request`

`url`, `methodPath` (e.g. `helloworld.Greeter/SayHello`), `methodDescriptor` (an inline
proto definition), `message` (`{content}`), `metadata` (per-call headers as
`{key, value}` array entries), `auth`, `schema`, `scripts`, `examples`, `settings`.

`settings`: `secureConnection`, `strictSSL`, `serverNameOverride`,
`maxResponseMessageSize`, `includeDefaultFields`, `connectionTimeout`.

`scripts` entries have `type` `beforeInvoke`, `onIncomingMessage` (runs for each
message the server sends) or `afterResponse` on a gRPC request.

## Examples

Examples live in `.resources/<request-name>.resources/examples/*.example.yaml`, with
`$kind` `grpc-example`. Its `response` requires `code` and `messages`. Every example kind requires `response`. An `*-example` kind is
rejected in a `*.request.yaml`, and a `*-request` kind is rejected in a `*.example.yaml`.
