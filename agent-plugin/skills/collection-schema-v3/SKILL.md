---
name: collection-schema-v3
description: Use when writing or debugging local Postman v3 collection, environment or globals files, fixing collection lint failures, or changing a v2.1 export (`*.postman_collection.json`), which migrates to v3 first. Keeps the per-entity YAML files and their shapes. Use for requests such as "fix this request YAML".
---

# Collection Schema (v3, Git-Native)

A v3 collection is a directory of independently editable entities. A change to
one request, example, or assertion can be reviewed in a PR beside the code it
checks, without regenerating a single large collection export. The CLI writes
these files in the shapes below; `postman collection -h` lists the commands.

A v2.1 export (`*.postman_collection.json`) becomes v3 files with
`postman collection migrate <file> -o postman/collections/<name>`, which the
CLI's `request`, `folder`, `example` and `lint` commands then work on.

1. Edit the entity that owns the change. Top-level directories under
   `postman/collections/` are collections; nested folders organize requests.
   Requests live in `*.request.yaml`, scope metadata in
   `.resources/definition.yaml`, and saved responses in
   `.resources/<request-name>.resources/examples/*.example.yaml`.
   `.resources/` holds metadata and examples, not runnable request files.
   Done when you can name the one file the change belongs in.
2. Preserve inherited auth, variables, and scripts when changing a request.
   Collection/folder definitions supply shared context; copying every inherited
   field into each request creates competing values and noisy future edits.
   See **variables** when deciding the scope of a value or secret reference.
   Done when the request adds no field it already inherits.
3. Consult the reference section for the entity being changed:
   [HTTP requests, examples, and definitions](reference/http.md),
   [environment files](reference/environment.md), or
   [other protocols](reference/other_protocols.md).
   Protocols have different URL, body, script, and settings shapes; an HTTP
   field is not necessarily valid on another request kind.
   For globals files, use the [globals reference](reference/globals.md).
   Dataset YAML belongs to **datasets**; mocks belong to **api-mocking**.
   Done when the fields you write come from the reference for that kind.
4. Preserve types at the YAML boundary. Quote `{{variables}}` and strings that
   resemble booleans or numbers; JSON bodies are string content, best expressed
   with block scalars. A syntactically valid YAML object can still be the wrong
   request body shape. The HTTP reference gives the exact fields. Done when
   every variable and lookalike string is quoted.
5. Keep edits local to the intended entity. `order` is a numeric relative
   ordering, so spaced values allow insertion without renumbering siblings.
   Keep filenames portable and unique case-insensitively; a display `name`
   can preserve characters that cannot appear in a filename. Renaming a request
   also requires checking its examples path. Done when the diff touches only
   the intended entity and its examples.
6. Save examples for behavior consumers need to understand or simulate.
   Their schemas feed **api-documentation** (its docs and readiness score)
   and **api-mocking**; structural validity alone does not make an example
   accurate or useful. Assertions derived from the contract belong with the
   request through **api-testing**. Done when each behavior a consumer handles
   has a saved example.

## Verification

Run `postman collection lint <collection-path>` for collection changes and
`postman environment lint <path>` for environment changes. Review warnings as
well as errors: an ignored field can change behavior even when parsing succeeds.
`collection lint` reports an unrecognised field as a
warning (`FMT206` in a request, `FMT207` in an example or message, `FMT208` in
`definition.yaml`); an older CLI drops it without a message, so a field that
vanishes with no warning means updating the CLI. Lint gives no such
warning for `mcp-request` or `kafka-request`, or for a field nested in a
collection variable, so check those against the reference by hand.
Use `postman workspace lint` when checking relationships across entities or
workspace manifest mappings. It lints every entity in the workspace and
`.postman/resources.yaml`, so an error in any one of them fails the whole run,
and it needs that manifest; `--fix` can rewrite files outside the one you are
editing, so review its diff.

Inspect the diff for unintended scope changes. When execution is appropriate,
run the changed request through its collection to check inherited context.
For script changes, check that the changed script executed and produced its
intended effect; compare assertion counts with the assertions expected for that
run. A setup script may intentionally have none, and unrelated passing assertions
do not prove the changed script worked. Report structural validation separately
from behavior verified against a target.
