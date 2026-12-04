---
name: application-testing
description: Use when connecting Playwright end-to-end tests to Postman — capturing their network traffic, generating a collection from that traffic, matching it against a collection contract, measuring which APIs the tests cover, setting it up in CI, or debugging why capture shows nothing. Runs `postman application test`, which wraps Playwright, runs pm.test assertions on captured traffic and publishes results to Application Inventory. Covers the Postman side only, not Playwright test authoring or Playwright failures unrelated to capture. Use for requests such as "connect my Playwright tests to Postman" or "which APIs are my e2e tests not hitting".
---

# Application Test

`postman application test` (alias `postman app test`) answers **did my app's
actual HTTP calls conform to the collection contract?** It sends no requests of
its own. It spawns the Playwright command, whose capture plugin records the
app's traffic; the CLI matches each captured request against the collections
and runs the `pm.test` assertions saved on the matched items, then publishes
the run to Application Inventory in the bound workspace: Playwright results
beside captured, matched and assertion counts, compared run over run. Whether
an endpoint responds correctly is **api-testing**'s `collection run`.

Run every `postman app` command from the repository root, where
`postman.config.cjs`, `.postman/resources.yaml` and `postman/collections/`
live. `postman app test --help` lists the installed CLI's flags; take them from
there.

## Prerequisites

Check each against the repository and act only on what is missing. Done when
all four hold:

1. **A Playwright project:** a `playwright.config.*` file and `@playwright/test`
   as a dependency. Without one there is nothing to capture, and setting up
   Playwright is out of scope: report that and stop.
2. **The capture plugin:** `postman app setup-capture --dry-run` shows the
   state without touching files. Not configured → `postman app setup-capture --yes`;
   if patching fails on a non-standard config export, install
   `postman-playwright` as a dev dependency and wrap the config export with
   `withPostman()` by hand. A project using `attachNetworkCapture()` in spec
   files is already set up (the legacy pattern still works); migrate it only on
   request.
3. **Servers reachable:** a `webServer` entry in `playwright.config.*`, present
   unconditionally, starts them. Absent or conditional, confirm they answer
   before running, and surface the start command from `webServer.command`,
   `package.json` scripts or the README.
4. **Publishing set up, when the run should be recorded:** the workspace bound
   in `.postman/resources.yaml` (for CI, commit it after running init locally)
   and credentials. With `POSTMAN_API_KEY` in the environment, run
   `postman login --with-api-key "$POSTMAN_API_KEY"`; without it, tell the user,
   since browser login needs a human. A local debugging or dry run passes
   `--report-events false` and needs neither.

## Running

**First run, no `postman.config.cjs`:** it writes the choices below into that
file as the defaults for every later run, so confirm both with the user:

- the test command: the project's own script from `package.json` (such as
  `npm run test:e2e`), where the CLI would default to `npx playwright test`;
- the collection under `postman/collections/`, or, with none, whether to
  generate one from captured traffic.

Then run `postman app test --target-collection <path>` or
`postman app test --generate-collection`, and let the CLI write
`postman.config.cjs`. Non-interactive with no collection source, it exits 2.

**Later runs:** the config is the source of truth; run `postman app test`
alone, overriding single values per run with the flags in `--help`. The
generated file's comments document every field: `command`,
`targets.default.collections`, `filters` for noisy requests, `transformers`
that rewrite staging or proxy URLs before matching, and more `targets` for
other environments.

**Capture-only mode** writes the captured traffic to disk as a collection and
skips matching, so a target collection passed with it does nothing. Use it to
review traffic before choosing a collection structure; `--generate-collection`
is the one-step path that generates, tests and saves to config.

`postman app test` replaces the deprecated `postman app init`, running the same
setup on first use.

## Reading results

- **`not matched` is a coverage gap,** not a failure: those requests ran no
  assertions and leave the exit code alone. Run with
  `--verbose --no-report-events` to see the URLs without publishing a
  diagnostic run. Then fix the collection choice (`targets.default.collections`
  or the target-collection flag), or add a `transformers` entry for a staging
  prefix or proxy path. Transformers rewrite the URL for matching only; the raw
  URL is kept.
- **The exit code is Playwright's.** A run whose Postman assertions fail while
  every Playwright `expect()` passes exits 0, so a CI gate on Postman
  assertions reads the summary table or the published results.
- **Each run publishes a new Application Inventory entry,** unless
  `--report-events false`.
- **A flag in this skill unrecognized,** or behavior that differs: compare
  `postman --version` with the latest release and update the CLI. The CLI's
  error output names the failure and its fix.

## Verification

Report the captured, matched, not-matched and assertion counts from the
summary table, and whether results were published (a `View results:` URL) or
kept local. For a "nothing captured" issue, name the capture format detected
(Playwright JSON report or legacy NDJSON) and the directory the CLI scanned.

Postman docs: https://learning.postman.com/docs/postman-cli/postman-cli-application/#postman-app-test
