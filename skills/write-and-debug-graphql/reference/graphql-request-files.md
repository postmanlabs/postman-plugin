# GraphQL request files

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

## `graphql-request`

`url`, `query`, `variables` (a **string** of JSON), `headers`, `auth`, `schema`,
`scripts`, `examples`, `settings`.

There is **no `queryParams`** — put query-string parameters in the `url`.

`settings`: `disabledSystemHeaders`.

`scripts` entries have `type` `beforeQuery` or `afterResponse` on a GraphQL
request.

`schema` is one shape chosen by `source`:

```yaml
schema: {source: none}
```
```yaml
schema: {source: auto}
```
```yaml
schema:
  source: file
  location: ./schema.graphql
```
```yaml
schema:
  source: api
  apiId: <id>
  versionId: <id>          # releaseId optional
```
```yaml
schema:
  source: specification
  specificationId: <id>
```

## Examples

Examples live in `.resources/<request-name>.resources/examples/*.example.yaml`, with
`$kind` `graphql-example`. Its `response` requires `events`. Every example kind requires `response`. An `*-example` kind is
rejected in a `*.request.yaml`, and a `*-request` kind is rejected in a `*.example.yaml`.
