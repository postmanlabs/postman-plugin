---
name: plain-language-tests
description: Use when writing, generating or fixing Playwright tests for an application test, through plain-language tests — `*.test.yaml` files that say in plain words what each Playwright test must check. Plans draft tests from a request or an existing Playwright project, generates Playwright code from them by exploring the app, lints them with `postman app project lint` (`--fix`, `--accept`), and heals a failed test against its words. Use for requests such as "add a test for login", "write tests for checkout", "create a Playwright project that tests sign-in and search", "lint my tests" or "my application test failed, fix it".
---

# Plain-Language Tests

Run every `postman app project` command the way the `postman:cloud-app-tests` skill's Overview says: from the repository root, with `--json`, and with `POSTMAN_CLI_APP_TEST_SYNC=1` set. Pushing a test, cloud runs and reading reports are in that skill; load it for those.

## Overview

**Plain-language tests are the recommended way to manage application tests.** Each test says in plain words what must hold, so an agent can write, check and repair its Playwright code against it, in the user's own words. New projects from `create` start with them; an existing Playwright project can adopt them at any time (see [Index an existing project](#index-an-existing-project)). Until it does, nothing requires them: running, pushing, reports, `include`, `sync: false`, and writing and debugging Playwright code (`npx playwright test`, `--debug`, `--ui`, traces) work the same with or without them.

The work runs in three phases, each with its own inputs, output and gate, and each handing off to the next through files:

| Phase | Like Playwright's | Input | Output | Gate |
|:--|:--|:--|:--|:--|
| [Plan](#plan--from-a-request-or-an-existing-project-to-draft-tests) | planner | A request, or an existing spec | Draft tests in a `*.test.yaml` | `lint --fix` gives ids, 0 errors; the user confirms |
| [Generate](#generate--from-tests-to-playwright-code) | generator | A test with no code, or a changed one | Its Playwright test | Local pass, clean lint, passing draft run; the user agrees, then `--accept` |
| [Heal](#heal--when-a-run-fails) | healer | A failed run's `summary.failures` | A repaired Playwright test, or an app bug report | Same as Generate |

A phase is done when its gate's CLI output says so, never on the agent's own word. Each phase stops after 3 failed attempts at its gate and reports what failed, rather than loosening anything to get through.

Check `postman app project lint <folder> --json` first:

- **`testDocuments: []` — a plain Playwright project.** Its code is the source of truth, and the rest of this skill does not apply. Work with it as any Playwright project: edit its code when the user asks, and explain failures from `message`, `location`, `report.json` and the cloud-readiness checklist (see the `postman:cloud-app-tests` skill's "Run and read results"). Offer once to index its tests into plain-language tests (see [Index an existing project](#index-an-existing-project)); if the user declines, do not offer again, and never create a test document unasked.
- **Test documents present** — the tests are the source of truth for the Playwright tests that carry their ids; follow Plan, Generate and Heal below. Playwright tests with no id in such a folder are left as they are, apart from lint's `artifact_without_test`.

## Tests and test documents

A *test* is a plain-language statement of what must hold, kept in a test document: any `*.test.yaml` in the test folder (or listed under its `include`), uploaded with the test. Tests are the source of truth; the Playwright code is generated from them, committed, and the only thing that runs. People and agents edit tests; code is regenerated only when a test changes or a repair is accepted. Say *Playwright test* for code, never a bare "test".

A test says *what* must hold, not the clicks to get there: Generate works the steps out from the app, so a UI change does not make the test stale.

**Test documents are shared.** Push uploads them with the test, so everyone in the workspace can read them, and they sit in the repository's history. Never write a password, token, API key or real card or account number into `context`, `preconditions`, outcomes or constraints: name the variable the tests read it from instead ("signed in as the user in `E2E_USER`"). Test-only values meant to be public, such as a payment provider's documented test card, are fine.

For the exact format, run `postman app project schema`: it prints the JSON Schema lint checks documents against. In short:

```yaml
# postman/appTests/Checkout/checkout.test.yaml
context: Shop for signed-in and guest buyers. Test card 4242… always succeeds.
tests:
  - id: t_8f2c                     # written by `lint --fix`; never edit or reuse
    status: confirmed              # draft (proposed by an agent) | confirmed (accepted by a person)
    goal: A guest buys one item with a card and sees an order confirmation.
    preconditions:
      - Not signed in; cart has one in-stock item
    requiredOutcomes:              # the checks no repair may remove or weaken
      - Confirmation page shows the cart total
      - Order number is displayed
    constraints:                   # what the code, or any repair, must never do
      - Never use a real card
    generated: { test: 3f9a1c2e, code: 7b04d5aa }   # written by `lint --accept`; never edit
retired: [t_77cd]                  # ids of tests removed from this file; never reused
```

## Linking Playwright code to tests

The code links back by id, and checks each required outcome in its own step, named exactly:

```ts
test('A guest buys one item with a card and sees an order confirmation.',
  { annotation: { type: 'test', description: 't_8f2c' } },
  async ({ page }) => {
    // …
    await test.step('outcome: Confirmation page shows the cart total', async () => { /* expects */ });
    await test.step('outcome: Order number is displayed', async () => { /* expects */ });
  });
```

Title the Playwright test with its test's `goal`, so a reader sees what it proves. The id annotation is the link, not the title. One test may be checked by several Playwright tests; each carries exactly one id. To have several Playwright tests check one test, put the id on their `test.describe` instead; every test inside inherits it, and a test's own id overrides its group's:

```ts
test.describe('member', { annotation: { type: 'test', description: 't_19ab' } }, () => {
  test('pays with a voucher', async ({ page }) => {
    await test.step('outcome: Order number is displayed', () => checkOrderNumber(page));
  });
});
```

Write each `outcome:` step in the test's own body; helpers may do the work inside it, but a step inside a helper is invisible to lint. Call the test function `test` (`export const test = base.extend(…)` works).

## Lint and accept

**`postman app project lint [folder] --json`** checks the documents and their links to the code, from the files alone. Each problem has a `severity`: an `error`, or a `warning` such as `unknown_field` (a key the schema does not know, perhaps from a newer CLI: check its spelling). The problems are `invalid_document`, `invalid_test`, `unknown_field`, `missing_test_id`, `duplicate_test_id`, `retired_test_id` (an id listed under `retired` is in use again: remove it and `--fix`), `multiple_test_ids`, `test_without_artifact` (generate it), `artifact_without_test` (add its id, or index it), `outcome_without_step`, `step_without_outcome` (an `outcome:` step matching no outcome of its test, often left behind by a reworded outcome: update the step's text), `stale_artifact` (the test, or its document's `context`, changed since its code was accepted: regenerate), `hand_edited_artifact` (the code changed and the test did not: confirm the test still holds, or update it), `spec_not_read`. The output has `folders[]`, each with its `problems` and `plainTests` (to find a test by id), and `problems`, `errors`, `warnings` and `skippedOutside` for the whole run. `--fix` only gives tests without an id a new one.

**`lint <folder> --accept <id…> --json`** records that a test's current code implements its current statement, as the two `generated` hashes; the hash checks compare against them. It is always the last step, once the code is proven and the user agrees: never accept code that has not passed a draft run. `verifiedBy` in the output names that run, or is `null` when no passing draft run used this code — run one first. `--accept all` is only for after the user has approved every change; list the ids it accepted. It exits 0 when only warnings remain and non-zero on any error; push never runs it, and a draft run shows the same problems as `lintWarnings`. A folder with no test documents gets no code checks: tests are optional, and its Playwright tests run as they are but cannot heal. Lint never writes tests; that is Plan's job.

`create` writes an example, `tests/example.test.yaml`, with the format in its comments and its tests as `status: draft`, and an example spec linked to it.

## Browse the app

Plan, Generate and Heal all look at the running app, the way a manual tester would, instead of guessing from code.

1. **Find a way to browse.** Look through your own tools for one that drives a browser: Playwright MCP (`browser_navigate`, `browser_snapshot`, `browser_click`), a Chrome or browser extension, computer use, or any other. Use the first one you have. Prefer an accessibility snapshot to a screenshot: it gives the roles, names and text locators are built from.
2. **The app's URL** is `baseURL` in `playwright.config`, or the `webServer` it starts. Start from a fresh state (signed out, no leftover data) unless the test's `preconditions` say otherwise, and set those up as the test would.
3. **No browsing tool** — read the app's routes and source instead; then, in Generate and Heal, write the code and run `npx playwright test <spec> --grep "<goal>"` on this machine. On a failure, Playwright writes the page's snapshot to `test-results/**/error-context.md`: take locators from it, never from a guess.
4. **App not reachable from here** — say so, work from source, and let the draft run (which runs in the Postman cloud) be the first check.

**The seed.** Generated code follows a *seed*, the spec it copies imports, fixtures and setup from: `tests/seed.spec.ts` if the folder has one, otherwise the spec whose fixtures most Playwright tests use, otherwise the example spec `create` wrote. Never create a seed file unasked.

## Plan — from a request, or an existing project, to draft tests

- **Input:** the request, the folder's lint result, the seed and, if the user gives one, a PRD or app source.
- **Work:** browse each journey once (see [Browse the app](#browse-the-app)) to learn what the user would see, then write one test per behaviour, in the user's terms:
  - `goal` — one sentence, what it proves;
  - `preconditions` — the starting state; every test starts from a fresh state and runs on its own, in any order;
  - `requiredOutcomes` — what a person would see ("Order number is displayed", not `toBeVisible()`);
  - `constraints` — only what the user or the app makes explicit; never invent one;
  - add a failure case ("a wrong password shows an error") only when the request asks for or implies it.
- **Output:** the tests, `status: draft`, in the folder's test document for that area, or a new `tests/<area>.test.yaml` next to the specs they will need.
- **Gate:** `postman app project lint <folder> --fix --json` gives each its id and reports 0 errors.
- **Stop:** show the drafts to the user. Set `status: confirmed` only for those they accept, as written or corrected. Only Plan adds tests, and anything it adds is a draft.

Which request starts Plan:

- **A test for a folder with test documents** ("guests and saved-card users can check out", "add a test for login"): always write the test first, even for a single Playwright test the user describes in code terms.
- **A test for a plain Playwright project:** first ask whether the user wants plain-language tests or Playwright code only, and for the latter just write the code.
- **A new project from `create`** ("a new Playwright project that checks sign-in, search and playback"): it starts managed, with the example test document and spec. Write the requested journeys as tests in a new document (`tests/<area>.test.yaml`), then Generate their code; delete `tests/example.spec.ts` and `tests/example.test.yaml` only after that, so the folder is never left without a test document. The project stays managed even when other projects in the repository are plain Playwright; write Playwright code only if the user asks for it.
- **Index an existing project** — see below.

### Index an existing project

When the user wants an existing Playwright project managed this way (offer it when lint shows `testDocuments: []`), write tests for what its Playwright tests already check, then link the code to them. The Playwright tests must keep checking exactly what they did.

1. **Baseline.** Note `postman app project lint <folder> --json` (`playwrightTests`) and, if the user agrees, do a draft run, `postman app project run <folder> --json`, so you know which tests pass before anything changes.
2. **One test document per spec**, next to it: `tests/checkout.spec.ts` → `tests/checkout.test.yaml`. For a large project, do one spec at a time and show each before the next.
3. **One draft test per Playwright test**, read from its code, in the user's terms rather than the code's:
   - `goal` — what the Playwright test proves, one sentence; it may differ from the current title.
   - `preconditions` — what its `beforeEach`, fixtures and first steps set up: who is signed in, which data exists, which page.
   - `requiredOutcomes` — one per thing its assertions check, as a person would see it. Group the `expect`s that check one thing.
   - `constraints` — only what the code or the user makes explicit (a test card, no real payments); never invent one.
   - `status: draft`, no `id`.
   - A `describe` whose tests together check one thing gets one test, its id on the `describe` (see [Linking Playwright code to tests](#linking-playwright-code-to-tests)).
   - A Playwright test with no assertion, or whose purpose is unclear, gets no test: list it for the user to describe.
4. **Ids.** `postman app project lint <folder> --fix --json` gives each draft its id.
5. **Link the code, without changing what it checks:**
   - add `annotation: { type: 'test', description: '<id>' }` to each Playwright test (or its `describe`);
   - wrap the assertions for each outcome in `test.step('outcome: <outcome, word for word>', async () => { … })`, in the test's body; keep every `expect`, its order and its arguments;
   - title each Playwright test that carries its own id with its test's `goal` (a rename only; Playwright tests under a `describe` id keep their titles);
   - leave actions, fixtures and helpers as they are.
6. **Check.** `lint --json` is clean apart from Playwright tests left without a test (`artifact_without_test`), and a draft run gives the same results as the baseline. A different result means the linking changed behaviour: undo that change.
7. **Confirm.** Show the drafts beside the code they describe. Set `status: confirmed` only for those the user accepts, as written or corrected; then `postman app project lint <folder> --accept <id…> --json` for those. Drafts stay drafts; they are linted, but Heal does not repair against them.

## Generate — from tests to Playwright code

- **Input:** each test lint reports as `test_without_artifact`, or `stale_artifact` because its test changed. One test at a time.
- **Work:** from the seed's imports and fixtures, carry out the test in the app (see [Browse the app](#browse-the-app)): set up its `preconditions`, then reach and check each required outcome. Record what you do as the Playwright test:
  - locators from what the snapshot shows — `getByRole`, `getByLabel`, `getByText`, `getByTestId` — never a selector you have not seen on the page; a regular expression for text that changes (dates, counts, ids);
  - a comment with the intent before each action;
  - web-first assertions (`await expect(…)`) that wait on their own; no `waitForTimeout` and no `networkidle`;
  - nothing a `constraint` forbids.
- **Output:** the Playwright test, linked as in [Linking Playwright code to tests](#linking-playwright-code-to-tests): titled with its `goal`, the `{ type: 'test' }` annotation with its id, one `test.step('outcome: <outcome>')` per required outcome, word for word.
- **Gate**, in order; fix and retry a step that fails, at most 3 times:
  1. `npx playwright test <spec> --grep "<goal>"` passes on this machine, when the app is reachable from here.
  2. `lint <folder> --json` is clean for the folder, apart from the `stale_artifact` or `hand_edited_artifact` this resolves.
  3. A draft run passes: `postman app project run <folder> --test-id <id…> --json` (only the Playwright tests for those ids). A failure only there is cloud-readiness, not test logic: see the `postman:cloud-app-tests` skill's "Run and read results".
- **Stop:** after 3 failed tries at a step, stop and report the step, its error and what you tried. Never edit a test document to match the code, and never drop or loosen an outcome to pass.
- Show the user the code and the draft run; once they agree, `lint <folder> --accept <id…> --json`.

## Heal — when a run fails

- **Input:** the failed run's `summary.failures`; for a run id the user pastes, `postman app project report <folder|id> --run <runId> --json` returns the same `summary`. Each entry has `testIds`, `testStatus` (`draft` or `confirmed`), `failedOutcome` (the outcome whose step failed) and `tests`, the matching tests here, each with `goal`, `status`, `requiredOutcomes`, its `document` and `line`.

**Triage each failure first.** Only the last case is healed:

| The failure | Do |
|:--|:--|
| Its test is a `draft` | Report it in the test's words; suggest the user confirm the test. |
| Empty `tests` (no id, or a plain Playwright project) | Explain it from its error and report, as for any Playwright test; fix it only if the user asks. |
| Fails in the cloud, passes with `npx playwright test` here | Cloud-readiness: report it with the `postman:cloud-app-tests` skill's checklist; change no test. |
| A timeout or network error | Rerun it once, `run <folder> --test-id <id> --json`; if it passes, report it as flaky and change nothing. |
| A `confirmed` test, anything else | Heal it, below. |

**Heal:**

1. **Re-check it the way a manual tester would** (see [Browse the app](#browse-the-app)): from the test's statement, not the code, check whether the `goal` and the `failedOutcome` still hold in the app.
2. **It does not hold** — the app broke. Change nothing; report it in the test's words: "*goal*: *failed outcome* failed", what happened instead, and the run.
3. **It holds** — the app changed, the code is out of date. Read the app's recent commits or release notes to judge whether the change was intended; if it looks unintended, report it as a probable app bug instead. Otherwise fix *how* the Playwright test checks — a locator, a wait, test data — one change at a time, rerunning the draft run with `--test-id` after each.
- **Gate:** the same as Generate's: a clean lint, a passing draft run and the user's agreement, then `lint <folder> --accept <id> --json`.
- **Stop:** after 3 fixes that do not pass, stop and report the test, the outcome, the error and what you tried.

A repair may change how a test checks, never what it checks: removing or weakening a required outcome, breaking a constraint, or skipping the test with `test.fixme` or `test.skip` is reporting an app problem, not a repair. A repair never edits the test document.

---

## Critical Rules

1. **In a folder with test documents, a new Playwright test starts as a test.** For any request to add, write or create a test there, first write its test in a `*.test.yaml` (Plan), then the code from it (Generate). Never add Playwright code alone; it would only show up as `artifact_without_test`.
2. **Check for test documents first.** `postman app project lint <folder> --json`; with `testDocuments: []`, treat the folder as a plain Playwright project and do not apply this skill unless the user asks.
3. **In a folder with test documents, tests are the source of truth.** Change what is checked in the test document, with the user's confirmation, then regenerate the code; never edit a test document to match the code, and never set `status: confirmed` yourself.
4. **Look at the app, don't guess.** Every locator comes from a page snapshot, a browsing tool or Playwright's `error-context.md`.
5. **Each phase ends at its gate.** Done means the CLI says so; after 3 failed tries, stop and report.
6. **Accept only proven code.** `lint --accept` comes after a clean lint, a passing draft run and the user's agreement.
7. **A repair changes how a test checks, never what it checks.**

## Anti-patterns

- **Do not put secrets in a test document** — it is uploaded and shared with the workspace; refer to the environment variable instead.
- **Do not create a test document unasked**, or keep offering one after the user declined.
- **Do not weaken or skip a test to make it pass** — removing or loosening a required outcome, or `test.fixme`, is reporting an app problem, not a repair.
- **Do not write steps into a test** — a test says what must hold; the clicks belong in the code, where Generate and Heal keep them current.
- **Do not edit or reuse a test id** — history is keyed by it; `lint --fix` writes new ones.
- **Do not delete a test without retiring its id** — when the user removes a test, delete its entry and add its id to the document's `retired:` list, so it is never given to another test; then remove or relink the Playwright tests that carried it.
- **Do not write or edit `generated`** — only `lint --accept` writes it, and only after a passing draft run and the user's agreement.
- **Do not put `outcome:` steps inside helpers** — lint does not see them; write the step in the test's body and call the helper inside it.

## Verification

Report each phase's gate output, not a summary of it. For Plan, the drafts written, their ids from `lint --fix`, and which the user confirmed. For Generate, the tests the code was written for, how the app was browsed (which tool, or the local-run fallback), the lint result and the draft run id that proved it. For a repair, the triage result, the test id and goal it was checked against, the outcome that failed, and the draft run that verified it. For lint, the problem count per folder, and for `--accept` the ids accepted, any refused with why, and `verifiedBy`.
