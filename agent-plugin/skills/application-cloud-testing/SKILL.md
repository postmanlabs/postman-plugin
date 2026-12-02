---
name: application-cloud-testing
description: Use when running Playwright tests in the Postman cloud with `postman application project` (alias `postman app project`): creating an application test, syncing a Playwright folder to a workspace, a draft run of the files on disk before pushing, a cloud run of the pushed version, reading HTML and JSON reports and run history, a test that passes locally but fails in the cloud, or stopping a test from syncing. Use for requests such as "run my Playwright tests in the Postman cloud" or "why did my cloud application test fail". Plain-language tests, lint and healing are the `postman:application-test-management` skill; capturing traffic against a collection is `postman:application-testing`.
---

# Cloud Application Tests

## Overview

**Requires a Playwright project, and an app reachable from the Postman cloud.** There is no traffic capture or collection matching; for that, load the `postman:application-testing` skill. When a request such as "connect my Playwright tests to Postman" could mean either, that skill's "Choose the Route" section decides.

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

- **Playwright project** — a folder with a `playwright.config.*`, or none yet if `create` will scaffold one. This skill does not cover writing Playwright tests; generating them from plain-language tests is the `postman:application-test-management` skill.
- **Repository set up** — `.postman/resources.yaml` exists (`create` makes it when missing). If not, load the `postman:workspaces` skill (`postman init`).
- **Authentication** — if `POSTMAN_API_KEY` is in the environment, run `postman login --with-api-key "$POSTMAN_API_KEY"`. Otherwise surface the gap to the user; do not start `postman login` in an agentic context, as it needs a human to finish a browser flow.
- **Workspace link** — `.postman/resources.yaml` has a `workspace.id`. If not, load the `postman:workspaces` skill to link one. Every run needs it, a draft run included, and so does every command except `create` and `list` without `--workspace`.

---

## Setup

Check `postman app project list --json` first. It lists this repository's test folders, each with its `id` and `state`:

| State | Meaning |
|:--|:--|
| `in_sync` | The folder matches the version last synced. |
| `local_changes` | Files were edited, removed or added since the last sync (`changedFiles`). |
| `cloud_changes` | Someone pushed since the last sync. |
| `local_and_cloud_changes` | Both; pull first, as push would be refused. |
| `not_pushed` | A Playwright folder no test is connected to yet. |
| `folder_missing` | A connected folder that is gone. |
| `sync_off` | The folder has `sync: false` (see below). |
| `unknown` | The cloud could not be asked; `statusUnknown` says why. |

`postman app project list --workspace --json` lists the tests in the cloud instead, each with its folder here or `null` when it is not pulled into this repository. Act only on what is missing:

- **New project** — `postman app project create <name> --json` scaffolds a Playwright project in `postman/appTests/<name>/` (`example` without a name, so pass one), with `--lang ts|js` and `--browser chromium|firefox|webkit`. It works on this machine only: no login, no cloud call and no browser download, and it creates `.postman/` and `postman/` when they are missing. The next `postman workspace push` creates the test in Postman; a draft run first needs a linked workspace (see [Prerequisites](#prerequisites)). A new project is managed with plain-language tests: `create` writes an example test document, `tests/example.test.yaml` (`testDocument` in the output, beside `name`, `path` and `defaultName`), with its tests as `status: draft`, and an example spec linked to it, and lists what to do next in `nextSteps`. To add the user's tests, **load `postman:application-test-management` first**: write their journeys as tests in a `*.test.yaml` (Plan), then the Playwright code from them (Generate). Remove the example spec and `example.test.yaml` only once the user's own test document exists; deleting every test document turns the folder into a plain Playwright project. This holds even when other projects in the repository are plain Playwright, unless the user asks for Playwright code only.
- **Existing Playwright folder** (has a `playwright.config.*`):
  - **Under `postman/appTests/`** — `postman workspace push` finds it and creates the test.
  - **Anywhere else in the repository** — with the user's agreement, add its path, relative to `.postman/`, to `.postman/resources.yaml`:

    ```yaml
    localResources:
      appTests:
        - ../packages/github-e2e
    ```

    `postman app project list --json` then shows the folder as `not_pushed`. The next `postman workspace push` creates the test and records its `{ id, version }` under `cloudResources.appTests`; `list --json` then shows its id.
  - **Imports outside the folder** — if its specs import files outside the folder, push refuses it (`app_test_outside_folder`); tell the user before pushing.
  - **A test for it already in the cloud** — connect it instead of pushing a second one: see [When a folder and its cloud test are not connected](#when-a-folder-and-its-cloud-test-are-not-connected).
  - It stays a plain Playwright project, run and debugged as before; you may offer once to add plain-language tests (see [Plain-language tests](#plain-language-tests)).
- **New project outside `postman/appTests/`** — `postman app project create <name> --dir <path> --json` adds the folder to `localResources.appTests` itself.
- **Test made in the Postman app** — `postman workspace pull` brings it down with a `package.json`; run `npm install` in that folder to run it locally with Playwright.

### When a folder and its cloud test are not connected

A folder is connected when `cloudResources.appTests` in `.postman/resources.yaml` maps its path to the test's `{ id, version }`. Push, pull and cloud runs by folder all rely on it. If a test exists in the cloud but its folder is not mapped — `list --workspace --json` shows it with `folder: null` while the folder shows `not_pushed` in `list --json` — fix that **before** any pull or push:

- A pull puts a test it cannot map into a new folder, `postman/appTests/<name>/`, a second copy.
- A push of the unmapped folder creates a second cloud test.

Connect the folder to the test that exists by writing its mapping, with the user's agreement. Take the `id` and `version` from that test's entry in `postman app project list --workspace --json`, exactly as shown: a wrong or missing version makes the next push fail as a conflict.

```yaml
cloudResources:
  appTests:
    ../packages/github-e2e:                       # the folder's path from .postman/
      id: 1f1e802b-31da-4880-8298-95277e284a43    # `id` from list --workspace
      version: 1f1e802b-3937-44c0-af01-f5dda479d3f8   # `version` from list --workspace
```

A folder outside `postman/appTests/` also needs its path in `localResources.appTests`. Check with `postman app project list --json`: the folder should show its id and `in_sync` or `local_changes`, not `not_pushed`. The folder's earlier draft runs move under the id the next time an `app project` command reads them.

If a duplicate was already made, keep one pair, delete the other cloud test in the Postman app, and with the user's agreement delete the duplicate folder, its `cloudResources.appTests` entry and its `.postman/appTests/<id>.json` record.

### Files that are uploaded

Push, and a draft run, upload what a run needs: the Playwright config, the spec files and everything they import, `package.json` and its lockfile, and every test document (`*.test.yaml`) in the folder. It never uploads `.env*` or a file git ignores; a needed file that git ignores gets a `git_ignored` warning. `.npmrc`, `.yarnrc` and `.yarnrc.yml` are uploaded only when named outright under `include` (for a registry, store or modules-folder setting the run needs), never through a glob; check first that one holds no token (push warns, `package_manager_token`, when one holds `_authToken` or `npmAuthToken`). Push also warns, `retries_out_of_range`, when `playwright.config` sets `retries` above 3, and caps it at 3. A file the tests read without importing it — a JSON fixture read with `fs.readFileSync`, an upload fixture — is not found that way. List those under the folder's entry in `.postman/resources.yaml`, keyed by its path from `.postman/`:

```yaml
appTests:
  ../postman/appTests/Checkout:
    include:
      - fixtures/**
      - data/users.json
```

### Stop syncing a folder

`sync: false` under the same entry keeps the folder out of push and pull, and its cloud test is never deleted by a force sync. Removing it carries on from the same version.

```yaml
appTests:
  ../postman/appTests/Checkout:
    sync: false
```

There is no delete command. A test is deleted in the Postman app. Pull never removes a test deleted there from this repository; set `sync: false` on its folder, or the next push creates it again: as a new test with a new id, whose run history starts empty. Push warns, `recreated`, with the old and new ids; tell the user that the old run history does not carry over.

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
- **Files** — a fixture or data file the tests read without importing it; add it under `include:` (see [Files that are uploaded](#files-that-are-uploaded)).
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
- A cloud run of a connected folder also has `warnings`, which never stop the run: `unpushed_changes` means the folder has edits the run did not include (listed in `files`) — push and run again, or do a draft run; `cloud_changes` means someone pushed a newer version, which is what ran. With `--report`, `jsonReport` and `reportFolder` point at the saved reports.

To run part of a test, or change how it runs, for this run only (draft or cloud), add Playwright overrides: `--file <spec>` (or `spec:line`), `--project <name>`, `--grep <regex>`, `--grep-invert <regex>`, `--retries <0-3>`, `--test-timeout <ms, up to 60000>` and `--max-failures <n>`. Nothing is saved on the test; the output's `overrides` says what was used. `--test-id <id…>` runs only the Playwright tests carrying those plain-language test ids, draft or cloud: a draft run finds them in the specs on disk, a cloud run in the pushed version (an id not pushed yet exits 2; push first, or use a draft run). A cloud run's ids are kept per pushed version in `.postman/appTests/<id>/test-ids.json`, so the pushed source is downloaded at most once per version. An unknown id exits 2. `--timeout <minutes>` stops waiting (default 30). A cloud run keeps going; a draft run's results are then not saved.

**Earlier runs:**

```bash
postman app project runs postman/appTests/Checkout --json          # draft runs saved here (d_… ids), newest first
postman app project runs <app test id> --json                      # the test's cloud runs
postman app project report postman/appTests/Checkout --run d_<id> --json   # a saved draft run's report folder
postman app project report <app test id> --run <runId> --json      # downloads a cloud run's report
```

With `--run` and `--json`, `report` also returns the run's `summary`, with the same `failures` and `tests` as `run --json`, plus `reportError`, so a run id the user pastes is enough to explain or heal it. Draft runs exist only on the machine that ran them. Read `report.json` in the report folder for every test's full errors, output and attachments. The HTML report holds traces and screenshots; the user opens it with `postman app project report <target> --run <runId>`, which serves it with the Playwright version the cloud ran until stopped — leave that to the user.

### Where runs and reports are kept

Under `.postman/appTests/`, next to the sync records, never pushed, pulled or committed:

| Path | Holds |
|:--|:--|
| `<id>/runs/d_<runId>/` | Draft runs of the folder connected to test `<id>` |
| `draft/<folder>/runs/d_<runId>/` | Draft runs of a folder not connected yet; they move under the id once it is |
| `<id>/reports/<runId>/` | Downloaded reports of test `<id>`'s cloud runs |

Nothing here is deleted for you, and draft runs have no other copy.

---

## Plain-language tests

The recommended way to manage application tests, in the `postman:application-test-management` skill: tests in `*.test.yaml` that say in plain words what each Playwright test must check, with `postman app project lint`, and agents that plan, generate and heal tests against them. New projects from `create` start with them; existing Playwright projects can adopt them, and nothing requires them. Load that skill **before writing or changing any Playwright test in an application test folder**, when `postman app project lint <folder> --json` shows test documents, or when the user wants tests written, indexed, linted, fixed or healed in plain language. In a folder with test documents, a new Playwright test always starts as a test there, never code alone.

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
4. **Writing tests is the `postman:application-test-management` skill.** Load it before writing or changing any Playwright test in an application test folder, including the tests of a project `create` just made.

## Anti-patterns

- **Do not open the HTML report from an agent** — `postman app project report` without `--json` or `--no-open`, and `npx playwright show-report`, start a server that runs until stopped. Read `report.json` instead.
- **Do not delete a test folder by hand to stop syncing it** — set `sync: false` on its entry instead.
- **Do not edit the sync records** — `cloudResources.appTests` (folder → test id and version) and the `.postman/appTests/<id>.json` files; push and pull write them, apart from repairing a folder that is not connected (see [When a folder and its cloud test are not connected](#when-a-folder-and-its-cloud-test-are-not-connected)). Two parts of `resources.yaml` are for the user, or an agent with the user's agreement: the top-level `appTests` block (`include`, `sync`), and `localResources.appTests`, a plain list of folder paths.
- **Do not delete or move anything under `.postman/appTests/<id>/` or `.postman/appTests/draft/`** — it is run history, and the only copy of draft runs.
- **Do not edit tests to make a cloud run pass** — a failure that only happens in the cloud is a cloud-readiness problem to report (see [Run and read results](#run-and-read-results)).
- **Do not use `postman app test` to run an application test** — it runs Playwright locally and captures traffic; it has nothing to do with the cloud test.

## Verification

For `postman app project run`, state whether it was a draft or a cloud run, the run id (`d_…` for a draft run), the passed/failed/flaky/skipped counts, each failure's title and location, any `warnings`, and where the report was saved. For setup, state which test id the folder is connected to, from `postman app project list --json`.
