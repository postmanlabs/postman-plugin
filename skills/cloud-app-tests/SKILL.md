---
name: cloud-app-tests
description: Use when pushing a Playwright project to a Postman workspace and running it in Postman Cloud with `postman application project` (alias `postman app project`): creating an application test, syncing its folder, a draft run of the files on disk before pushing, a cloud run of the pushed version, run history, HTML and JSON reports, a test that passes locally but fails in the cloud, or stopping a test from syncing. Use for requests such as "run my Playwright tests in the Postman cloud", "push my app tests", "show the last run's report" or "why does it pass locally but fail in the cloud".
---

# Cloud Application Tests

## Overview

**Requires a Playwright project, and an app reachable from the Postman cloud.** There is no traffic capture or collection matching; for that, load the `postman:playwright-traffic-capture` skill. When a request such as "connect my Playwright tests to Postman" could mean either, that skill's "Choose the Route" section decides.

An *application test* is a Playwright project stored in the workspace and run by Postman. Its folder lives at `postman/appTests/<name>/` by default; `.postman/resources.yaml` records which folder is connected to which test. `postman workspace pull` and `postman workspace push` sync application tests along with the workspace's other files.

Every `postman app project run` is in the Postman cloud, and is one of two kinds. The target says which:

| Command | Run | Uses | What it is for | History |
|:--|:--|:--|:--|:--|
| `postman app project run <folder>` | **Draft run** | The folder's files as they are now, pushed or not | **A check in the cloud before a push:** does this test run the way it will there? | Saved on this machine only, under `.postman/appTests/` |
| `postman app project run <app test id>` | **Cloud run** | The test's last pushed version | Running the test everyone shares | The test's shared history in the cloud |

**A draft run checks your files in the cloud; it is not a replacement for `npx playwright test`.** Playwright on this machine runs with this machine's packages, browsers, environment variables and network. A draft run sends the same files a push would to the cloud, as a hidden draft test, and runs them the way a cloud run would: the cloud's Playwright, its dependency resolution, its runner environment, its network. What passes locally can still fail there: a package the cloud does not resolve, a fixture not uploaded, an env var or secret only set on this machine, an app URL only reachable from here, a browser or config difference. A draft run shows that before anything is pushed or anyone else sees it. Use `npx playwright test` to write and debug a test; use a draft run to check it will pass in the cloud.

Run every `postman app project` command **from the repository root**, the folder with `.postman/resources.yaml`. They do not search parent folders. Pass `--json` on every command in an agentic context: it prints one object to stdout, never prompts, and refuses with a named fix instead.

**Set `POSTMAN_CLI_APP_TEST_SYNC=1` first.** Application test sync is still behind this switch: without it, `postman app project` is not a command and `postman workspace push`/`pull` skip application tests. Export it once per shell (`export POSTMAN_CLI_APP_TEST_SYNC=1`) or prefix each command (`POSTMAN_CLI_APP_TEST_SYNC=1 postman app project list --json`).

Before constructing a command, run `postman app project <command> --help` to confirm its flags.

---

## Prerequisites

Assess each against the repository before acting; only act on what is missing.

- **Playwright project** — a folder with a `playwright.config.*`, or none yet if `create` will scaffold one. This skill does not cover writing Playwright tests; generating them from plain-language tests is the `postman:plain-language-tests` skill.
- **Repository set up** — `.postman/resources.yaml` exists (`create` makes it when missing). If not, load the `postman:workspaces` skill (`postman init`).
- **Authentication** — if `POSTMAN_API_KEY` is in the environment, run `postman login --with-api-key "$POSTMAN_API_KEY"`. Otherwise surface the gap to the user; do not start `postman login` in an agentic context, as it needs a human to finish a browser flow.
- **Workspace link** — `.postman/resources.yaml` has a `workspace.id`. If not, load the `postman:workspaces` skill to link one. Every run needs it, a draft run included, and so does every command except `create` and `list` without `--workspace`.

---

## Setup

Check `postman app project list --json` first. It lists this repository's test folders, each with its `id` and `state`:

| State | Meaning |
|:--|:--|
| `in_sync` | The folder holds exactly the files of the cloud's current version: neither a push nor a pull changes anything. |
| `differs` | The folder and the cloud's current version differ (`changedFiles`): edited, removed or added files, counting only files a push uploads. A push replaces the cloud's version with the folder's, and a pull the other way round, so ask the user which copy wins. |
| `not_pushed` | A Playwright folder whose test is not in Postman yet. |
| `folder_missing` | A connected folder that is gone. |
| `unknown` | The cloud could not be asked (`statusUnknown` says why), or the cloud's version has no file list yet (pushed by an older client) until the next push. |

`postman app project list --workspace --json` lists the tests in the cloud instead, each with its folder here or `null` when it is not pulled into this repository. Act only on what is missing:

- **New project** — `postman app project create <name> --json` scaffolds a Playwright project in `postman/appTests/<name>/` (`example` without a name, so pass one), with `--lang ts|js` and `--browser chromium|firefox|webkit`. It works on this machine only: no login, no cloud call and no browser download, and it creates `.postman/` and `postman/` when they are missing. It also maps the folder to a new test id in `cloudResources.appTests` (`id` in the output), and the next `postman workspace push` creates the test in Postman with that id: commit `.postman/resources.yaml` with the folder, so a push from CI reaches the same test; a draft run first needs a linked workspace (see [Prerequisites](#prerequisites)). A new project is managed with plain-language tests: `create` writes an example test document, `tests/example.test.yaml` (`testDocument` in the output, beside `name`, `path` and `defaultName`), with its tests as `status: draft`, and an example spec linked to it, and lists what to do next in `nextSteps`. To add the user's tests, **load `postman:plain-language-tests` first** and follow its Plan.
- **Existing Playwright folder** (has a `playwright.config.*`):
  - **Under `postman/appTests/`** — `postman workspace push` finds it and creates the test.
  - **Anywhere else in the repository** — with the user's agreement, add its path, relative to `.postman/`, to `.postman/resources.yaml`:

    ```yaml
    localResources:
      appTests:
        - ../packages/github-e2e
    ```

    `postman app project list --json` then shows the folder as `not_pushed`. The next `postman workspace push` creates the test and records its id under `cloudResources.appTests`; `list --json` then shows it.
  - **Imports outside the folder** — if its specs import files outside the folder, push refuses it (`app_test_outside_folder`); tell the user before pushing.
  - **A test for it already in the cloud** — connect it instead of pushing a second one: see [When a folder and its cloud test are not connected](#when-a-folder-and-its-cloud-test-are-not-connected).
  - It stays a plain Playwright project, run and debugged as before; you may offer once to add plain-language tests (see [Plain-language tests](#plain-language-tests)).
- **New project outside `postman/appTests/`** — `postman app project create <name> --dir <path> --json` adds the folder to `localResources.appTests` itself.
- **Test made in the Postman app** — `postman workspace pull` brings it down with a `package.json`; run `npm install` in that folder to run it locally with Playwright.

### When a folder and its cloud test are not connected

A folder is connected when `cloudResources.appTests` in `.postman/resources.yaml` maps its path to the test's id. Push, pull and cloud runs by folder all rely on it. If a test exists in the cloud but its folder is not mapped — `list --workspace --json` shows it with `folder: null` while the folder shows `not_pushed` **with `id: null`** in `list --json` — fix that **before** any pull or push. (A folder showing `not_pushed` with an id is one `create` mapped, waiting for its first push; leave its mapping alone.)

- A pull puts a test it cannot map into a new folder, `postman/appTests/<name>/`, a second copy.
- A push of the unmapped folder creates a second cloud test.

Connect the folder to the test that exists by writing its mapping, with the user's agreement. Take the `id` from that test's entry in `postman app project list --workspace --json`, exactly as shown. Pull before the next push if the cloud test has changes to keep: a push replaces the cloud's files with the folder's.

```yaml
cloudResources:
  appTests:
    ../packages/github-e2e: 1f1e802b-31da-4880-8298-95277e284a43   # the folder's path from .postman/: `id` from list --workspace
```

A folder outside `postman/appTests/` also needs its path in `localResources.appTests`. Check with `postman app project list --json`: the folder should show its id, not `not_pushed`. If its files match the cloud's it shows `in_sync` straight away. If it shows `differs`, ask the user which copy wins, then `postman workspace pull` (the cloud's) or `postman workspace push` (the folder's); afterwards it shows `in_sync`. The folder's earlier draft runs move under the id the next time an `app project` command reads them.

If a duplicate was already made, keep one pair, delete the other cloud test in the Postman app, and with the user's agreement delete the duplicate folder and its `cloudResources.appTests` entry.

### Files that are uploaded

Push, and a draft run, upload what a run needs, and where the folder is decides what that is:

- **A folder under `postman/appTests/`** holds only its test, so every file in it is uploaded, imported or not: fixtures, data files, upload files, notes.
- **A folder elsewhere in the repository** (listed in `localResources.appTests`) can be part of a larger project, so only what the run reaches is uploaded: the Playwright config, the spec files and everything they import, `package.json` and its lockfile, and every test document (`*.test.yaml`) in the folder. A file the tests read without importing it — a JSON fixture read with `fs.readFileSync`, an upload fixture — is not uploaded from such a folder; to have it uploaded, the test has to live under `postman/appTests/`. Because the upload follows imports, push refuses such a folder when an import cannot be followed (`app_test_unresolved_import`: a relative import or `#` alias that finds no file; `app_test_unparsable_source`: a code file that cannot be parsed; `app_test_config_not_read`: a config whose exported object cannot be read). Fix the import or the config; under `postman/appTests/` these are only warnings. Nothing outside the folder is uploaded yet: code a spec imports from outside it stops the push (`app_test_outside_folder`), and a `package.json`, lockfile or tsconfig above it (usually the repo root's) is left out with a `package_outside_folder` warning, so the cloud runs the test with its own Playwright and no other packages.

Either way, push never uploads `.env*`, `.gitignore`, `.npmrc`, `.yarnrc` or `.yarnrc.yml`, the config's `storageState`, `node_modules`, `test-results`, `playwright-report`, or a file git ignores; a needed file that git ignores gets a `git_ignored` warning. The cloud stores text only: a binary file the run imports stops the push, and one that is only in the folder (a screenshot baseline) is left out with a `binary_file_skipped` warning. Push also warns, `retries_out_of_range`, when `playwright.config` sets `retries` above 3, and caps it at 3.

### Stop syncing a folder

There is no setting yet that keeps one app test out of push and pull. A folder listed in `localResources.appTests` stops syncing when it is removed from that list; a folder under `postman/appTests/` is always synced. A force sync never deletes an app test: a test's run history is only in Postman.

There is no delete command. A test is deleted in the Postman app. Pull never removes a test deleted there from this repository; with the user's agreement, delete its folder too, or the next push creates it again: as a new test with a new id, whose run history starts empty. Push maps the folder to the new id; tell the user that the old run history does not carry over, and to commit `.postman/resources.yaml`.

### Pushing from CI

`postman workspace push --yes` in CI needs only the committed `.postman/resources.yaml`: it maps each folder to its test id, so the push updates that test and writes nothing back. The folder wins: a change made in the Postman app since the last pull is replaced, as for every other type the CLI pushes. A folder with no mapping yet is created on the push and mapped, but CI does not commit the mapping: push such a folder once from the repository and commit `resources.yaml`. Push compares each folder with the content hash of the cloud's current version, so CI uploads only the tests whose files changed; nothing is downloaded and nothing is written to the repository.

---

## Run and read results

A target is required. Without one the command exits 2 and lists both forms for each connected test; never guess between them.

**To run the files on disk in the cloud before pushing — a draft run:**

```bash
npx playwright test                                       # first: does it pass on this machine?
postman app project run postman/appTests/Checkout --json  # then: does it pass the way the cloud runs it?
```

It makes a hidden draft test from the folder (bundled exactly as push would), runs it in the cloud, always waits, and saves the results as soon as it ends. It works for a folder that was never pushed, but not without a linked workspace: after a fresh `create` in a repository with none, it refuses with "No workspace is linked" (exit 8), so link one first (log in, then `postman init`). `--no-wait` is refused (exit 2). It changes nothing anyone else sees: no version, no shared run. Do one before `postman workspace push` when the tests, their imports, `package.json` or the config changed, or when a cloud run failed and the tests pass on this machine.

When a test passes with `npx playwright test` but fails in a draft run, the difference is the cloud, not the test logic. Look for:

- **Dependencies** — a package missing from `package.json` or its lockfile, a version the cloud resolves differently, an import of a local path outside the folder. The upload's `files` list in the output shows exactly what the cloud got.
- **Files** — a fixture or data file the tests read without importing it, in a folder outside `postman/appTests/`, where only what the run reaches is uploaded; or a binary file, which the cloud does not store (see [Files that are uploaded](#files-that-are-uploaded)).
- **Environment** — an env var, secret or `.env` file only on this machine (`.env*` is never uploaded), or a `baseURL` that points at `localhost`.
- **Network** — the app under test, or a service it calls, is not reachable from the Postman cloud.
- **Config** — run options the cloud sets (browser, retries, viewport), or a `webServer` the cloud does not start.
- **A project that fails to load** — `summary.errors` holds errors outside any test, such as a spec that could not be imported.

Report these to the user as cloud-readiness problems, with what to change, rather than editing tests to work around them.

**To run the pushed version, the one others run — a cloud run:**

```bash
postman workspace push                                    # sync local changes first
postman app project run <app test id> --json --report
```

Read the JSON output:

- `passed` — `true` when the run succeeded and every test passed.
- `summary` — `passed`, `failed`, `flaky`, `skipped` counts; `failures[]` with each failed test's `title`, `file`, full `message`, `location`, `testIds`, `failedOutcome` and `tests` (see [Plain-language tests](#plain-language-tests)); `errors[]` / `errorMessages[]` for errors outside any test, such as a spec that failed to load. Each failure has `testStatus`, `draft` or `confirmed`, from the `status` of the test its id links to (a Playwright test with no id counts as confirmed). Drafts are counted apart, in `summary.drafts`, and left out of pass rates (`2 passed; drafts: 1 failed`), in `run`, `runs` and `report`; a failed draft still fails the run (exit 1).
- A draft run's output is its saved `run.json`: `id` (`d_…`), `folder`, `appTestId` (`null` for a folder never pushed), `draftTestId`, `runId`, `state`, `files` uploaded, plus `summary`, `lintWarnings`, `reportFolder` and `jsonReport`.
- A cloud run of a connected folder also has `warnings`, which never stop the run: `differs_from_cloud` means the folder and the cloud's version differ (listed in `files`) and the cloud ran its version — push and run again, or do a draft run; `sync_unknown` means the cloud's version has no file list to compare with until the next push. With `--report`, `jsonReport` and `reportFolder` point at the saved reports.

To run part of a test, or change how it runs, for this run only (draft or cloud), put Playwright options after `--`, in Playwright's own syntax: spec files (or `spec:line`), `--project <name>`, `-g, --grep <regex>`, `--grep-invert <regex>`, `--retries <0-3>`, `--timeout <ms>` (per test, 1000 to 60000 milliseconds) and `--max-failures <n>` (`-x` is 1). For example `postman app project run postman/appTests/Checkout --json -- --grep @smoke --retries 1`, or `-- tests/checkout.spec.ts:42`. A value starting with `-` needs `--flag=value`. Any other Playwright option, or a Postman option such as `-e` or `--json`, after `--` exits 2. Nothing is saved on the test; the output's `overrides` says what was used. `--test-id <id…>` runs only the Playwright tests carrying those plain-language test ids, draft or cloud: a draft run finds them in the specs on disk, a cloud run in the pushed version (an id not pushed yet exits 2; push first, or use a draft run). A cloud run's ids are kept per pushed version in `.postman/appTests/<id>/test-ids.json`, so the pushed source is downloaded at most once per version. An unknown id exits 2. `--wait-timeout <minutes>`, before `--`, stops waiting (default 30). A cloud run keeps going; a draft run's results are then not saved.

`-e, --environment <path|id>` (optional) gives the run an environment, whose enabled variables the tests read as `process.env.<key>` in the cloud. Without it the tests get no environment variables. It takes a local `*.environment.yaml`, `.yml` or `.json` file, whose enabled variables are uploaded with the run (at most 1000 and 512 KiB), or an environment UID (`<ownerId>-<id>`) or its Postman API URL. Shared Vault secrets are sent as links and resolved in the cloud; a Local Vault variable cannot be read there, so it is left out, with a `local_vault_variables` warning. An `NPM_TOKEN` variable authenticates the cloud's `npm install`; in a file it must be `secret: true` or a Shared Vault link, or the run exits 2 before anything is uploaded.

**Earlier runs:**

```bash
postman app project runs postman/appTests/Checkout --json          # draft runs saved here (d_… ids), newest first
postman app project runs <app test id> --json                      # the test's cloud runs
postman app project report postman/appTests/Checkout --run d_<id> --json   # a saved draft run's report folder
postman app project report <app test id> --run <runId> --json      # downloads a cloud run's report
```

With `--run` and `--json`, `report` also returns the run's `summary`, with the same `failures` and `tests` as `run --json`, plus `reportError`, so a run id the user pastes is enough to explain or heal it. Draft runs exist only on the machine that ran them. Read `report.json` in the report folder for every test's full errors, output and attachments. The HTML report holds traces and screenshots; the user opens it with `postman app project report <target> --run <runId>`, which serves it with the Playwright version the cloud ran until stopped — leave that to the user.

### Where runs and reports are kept

Under `.postman/appTests/`, never pushed, pulled or committed:

| Path | Holds |
|:--|:--|
| `<id>/runs/d_<runId>/` | Draft runs of the folder connected to test `<id>` |
| `draft/<folder>/runs/d_<runId>/` | Draft runs of a folder not connected yet; they move under the id once it is |
| `<id>/reports/<runId>/` | Downloaded reports of test `<id>`'s cloud runs |

Nothing here is deleted for you, and draft runs have no other copy.

---

## Plain-language tests

**Writing, generating, linting or fixing a test is the `postman:plain-language-tests` skill.** Load it before writing or changing any Playwright test in an application test folder, and to heal a failed run.

Without test documents, a folder is a plain Playwright project: run, push and debug it as usual (`npx playwright test`, traces, reports), and explain a failure from its `message`, `location` and `report.json`. A run's `summary.failures[]` carries `testIds`, `tests` and `failedOutcome` for tests that have them, and a draft run's `lintWarnings` lists the folder's lint problems (a cloud run shows none); they never change a run's outcome.

---

## Exit codes

| Code | Meaning |
|:--|:--|
| 0 | Success, an empty listing included; for `run`, every test passed. |
| 1 | A test failed (a draft one included), the run did not succeed, or the wait timed out. |
| 2 | Usage: a missing or unrecognised target, a bad flag, `--no-wait` for a draft run, or an unknown `--test-id`. |
| 3 | Not logged in. |
| 5 | A login or setup prompt was declined. |
| 8 | Refused: the named thing is missing — no such run, not a test folder, the test is not in the linked workspace or has no pushed version, no workspace is linked, or the repository is not set up. The message names the fix. |

---

## Critical Rules

1. **Always pass a target.** A folder is a draft run: the files on disk, run in the cloud before a push. An app test id is a cloud run of the pushed version. Never guess which the user meant.
2. **A cloud run uses what was pushed.** Run `postman workspace push` first, or do a draft run, when the folder has changes.
3. **Run from the repository root.** The commands do not search parent folders.
4. **Writing and fixing tests is the `postman:plain-language-tests` skill.** Load it before writing or changing any Playwright test in an application test folder, including the tests of a project `create` just made.

## Anti-patterns

- **Do not open the HTML report from an agent** — `postman app project report` without `--json` or `--no-open`, and `npx playwright show-report`, start a server that runs until stopped. Read `report.json` instead.
- **Do not edit the mappings** — `cloudResources.appTests` (folder → test id); push and pull write them, apart from repairing a folder that is not connected (see [When a folder and its cloud test are not connected](#when-a-folder-and-its-cloud-test-are-not-connected)) and renaming a folder: then, with the user's agreement, change its path in `cloudResources.appTests` and in `localResources.appTests`, keeping the id, or every push is refused until the old path is gone. One part of `resources.yaml` is for the user, or an agent with the user's agreement: `localResources.appTests`, a plain list of folder paths.
- **Do not delete or move anything under `.postman/appTests/<id>/` or `.postman/appTests/draft/`** — it is run history, and the only copy of draft runs.
- **Do not edit tests to make a cloud run pass** — a failure that only happens in the cloud is a cloud-readiness problem to report (see [Run and read results](#run-and-read-results)).
- **Do not use `postman app test` to run an application test** — it runs Playwright locally and captures traffic; it has nothing to do with the cloud test.

## Verification

For `postman app project run`, state whether it was a draft or a cloud run, the run id (`d_…` for a draft run), the passed/failed/flaky/skipped counts, each failure's title and location, any `warnings`, and where the report was saved. For setup, state which test id the folder is connected to, from `postman app project list --json`.
