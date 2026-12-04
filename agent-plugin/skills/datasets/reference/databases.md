# Database sources

A database source needs a sign-in and a paid plan, even in a local manifest;
JDBC needs Enterprise. Check both before starting.

## Credentials

Choose credentials before adding the source. Credential flags, JDBC
`--var`/`--prop` values and `--vars-file` entries accept:

- `vault:<KEY>`, a Shared Vault secret (preferred), or `vault:<vaultId>/<secretId>`;
- `env:<NAME>`, which reads `POSTMAN_VAULT_<NAME>` when the dataset runs (local
  manifests only; the CI idiom).

A literal works with a warning but lands in shell history and in the stored
YAML; `--vars-file -` keeps it out of argv, not out of the file. A secret typed
into a JDBC `--url-template` is rejected: use a `{{placeholder}}` and `--var`.
The "Secrets" section of `dataset source add -h` is authoritative for the
installed CLI; **variables** covers vault handling.

## Query modes

The default federated SQLite path joins supported sources. `--source <name>`
sends SQL to one source in its native dialect. Switching modes to silence a SQL
error changes the query's meaning. JDBC requires the native path and can't join
in the federated layer; native database connectors can federate.

## JDBC

`dataset jdbc inspect <driver.jar>` works signed out but needs Java and a driver
JAR on disk; the CLI doesn't download one. It supplies the driver class, URL
template, variables and properties for `source add`; `--from-source` reuses a
connection.

## Testing the connection

Adding a JDBC source tests connectivity unless disabled; a native source needs a
separate `dataset source test`, so a saved source isn't yet a working
connection. `source test` separates connectivity from SQL errors; file and URL
sources have nothing to test. An engine start-up failure may need `data_dir`'s
daemon log rather than a different query.
