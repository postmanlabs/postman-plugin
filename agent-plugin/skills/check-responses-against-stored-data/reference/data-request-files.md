# Data request files

These files live in a v3 collection under `postman/collections/`. The layout,
YAML and naming rules, lint, and the auth, body and script shapes shared with
HTTP are in **postman:verify-an-api-change**'s collection file reference.
`postman collection request add` has no data type (CLI 1.97.0), so write these
files by hand and lint them.

`$kind` is required. It is the only required field. Only `*.request.yaml` files are discovered
as requests; the right fields in a differently named file don't make it
runnable. HTTP settings don't apply to other protocols. `id`, `name`,
`description` and `order` are available on every kind and omitted below.
Structural validity doesn't show that the configured server is reachable.

## `data-request`

`url` (a connection string), `query`, `type`, `settings`, `auth`, `visualizations`.
`type` is `postgres`, `mysql`, `redis`, `csv`, `json` or `xlsx` and selects the
`settings` shape; a draft without `type` is valid but has no `settings`. There is no
`scripts`.

Data requests have no example kind. A dataset (`.dataset.yaml`) is a different file; see **postman:drive-tests-from-datasets**.
