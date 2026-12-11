---
name: collection-file-format
description: Use when reading, writing or fixing local Postman v3 collection, environment or globals files (`*.request.yaml`, `.resources/definition.yaml`, examples, `*.environment.yaml`) for any protocol, when `postman collection lint` reports errors, or when a v2.1 `*.postman_collection.json` export has to be migrated. Reference for the file layout, inherited context and the field shapes that make files parse. Use for requests such as "fix this request YAML" or "add an example to this request".
---

# Collection file format (v3)

A v3 collection is a directory of small files, one per request, folder and
example, so a change to one request is reviewed beside the code it checks.
Prefer the CLI to hand edits: `postman collection request`, `folder` and
`example` create files in the right shape. `postman collection --help` lists
them.

1. **Edit the file that owns the change.** Top-level directories under
   `postman/collections/` are collections. Requests are `*.request.yaml`,
   collection and folder settings are in `.resources/definition.yaml`, and
   saved responses are in
   `.resources/<request-name>.resources/examples/*.example.yaml`. Only
   `*.request.yaml` files run.
2. **Keep inherited context inherited.** Auth, variables and scripts set on a
   collection or folder apply to every request under it. Copying them into
   each request creates competing values.
3. **Read the reference for the kind you are editing.** Protocols have
   different fields. An HTTP field isn't valid on a gRPC or Kafka request.
   - [HTTP requests, examples and definitions](reference/http.md)
   - [GraphQL, gRPC, WebSocket, Socket.IO, MQTT, MCP, Kafka and LLM](reference/other_protocols.md)
   - [Environments](reference/environment.md) and [globals](reference/globals.md)
4. **Keep types right at the YAML boundary.** Quote `{{variables}}` and
   strings that look like booleans or numbers. Write JSON bodies as block
   scalars.
5. **Keep file names portable and unique,** regardless of case. `order` is a
   relative number, so leave gaps between siblings. Renaming a request means
   renaming its examples folder too.
6. **Migrate v2.1 exports first:** `postman collection migrate <file> -o
   postman/collections/<name>`.

Dataset files are covered in **postman:drive-tests-from-datasets**, mocks
and simulations in **postman:run-against-mocks**, and where secrets belong in
**postman:handle-auth-and-secrets**.

## Verification

Run `postman collection lint <path>` and `postman environment lint <path>`,
and read warnings as well as errors. An unknown field is a warning
(`FMT206`–`FMT208`) and is otherwise ignored. Lint doesn't flag unknown fields
on `mcp-request` or `kafka-request`, or inside collection variables, so check
those against the reference. `postman workspace lint` checks every entity and
`.postman/resources.yaml` together, and its `--fix` can rewrite other files,
so review the diff. Structure that parses doesn't show a request works. Run it
to check that.
