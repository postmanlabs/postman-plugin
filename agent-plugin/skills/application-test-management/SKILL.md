---
name: application-test-management
description: Use when writing, generating, checking or repairing application tests through plain-language tests: `*.test.yaml` files that say what each Playwright test must check (goal, preconditions, required outcomes, constraints), linked to the code by id and `outcome:` steps. Covers planning draft tests from a request, indexing an existing Playwright project, generating Playwright code from tests, `postman app project lint` with `--fix` and `--accept`, and healing a failed run against the test's words. Use for requests such as "add a test for login", "create a Playwright project that tests sign-in and search", "lint my tests" or "fix my failing application test". Running, pushing and reports are the `postman:application-cloud-testing` skill.
---

# Application Test Management

Run every `postman app project` command from the repository root, with `--json` in an agentic context, and with `POSTMAN_CLI_APP_TEST_SYNC=1` set (export it once per shell, or prefix each command; see the `postman:application-cloud-testing` skill). Running a test, pushing it and reading its reports are in the `postman:application-cloud-testing` skill; load it for those.

## Overview

**Plain-language tests are the recommended way to manage application tests.** Each test says in plain words what must hold, so an agent can write, check and repair its Playwright code against it, in the user's own words. New projects from `create` start with them; an existing Playwright project can adopt them at any time (see [Index an existing project](#index-an-existing-project)). Until it does, nothing requires them: running, pushing, reports, `include`, `sync: false`, and writing and debugging Playwright code (`npx playwright test`, `--debug`, `--ui`, traces) work the same with or without them.

Check `postman app project lint <folder> --json` first:

- **`testDocuments: []` — a plain Playwright project.** Its code is the source of truth, and the rest of this skill does not apply. Work with it as any Playwright project: edit its code when the user asks, and explain failures from `message`, `location`, `report.json` and the cloud-readiness checklist (see the `postman:application-cloud-testing` skill's "Run and read results"). Offer once to index its tests into plain-language tests (see [Plan](#plan--from-a-request-or-an-existing-project-to-draft-tests)); if the user declines, do not offer again, and never create a test document unasked.
- **Test documents present** — the tests are the source of truth for the Playwright tests that carry their ids; follow Plan, Generate and Heal below. Playwright tests with no id in such a folder are left as they are, apart from lint's `artifact_without_test`.

## Tests and test documents

A *test* is a plain-language statement of what must hold, kept in a test document: any `*.test.yaml` in the test folder (or listed under its `include`), uploaded with the test. Tests are the source of truth; the Playwright code is generated from them, committed, and the only thing that runs. People and agents edit tests; code is regenerated only when a test changes or a repair is accepted. Say *Playwright test* for code, never a bare "test".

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

## Plan — from a request, or an existing project, to draft tests

- **From a request** ("guests and saved-card users can check out", "add a test for login"): in a folder with test documents, always write the test first, even for a single Playwright test the user describes in code terms; in a plain Playwright project, first ask whether the user wants plain-language tests or Playwright code only, and for the latter just write the code. Otherwise write one test per behaviour in a test document, `status: draft`, with `goal`, `preconditions`, `requiredOutcomes` and `constraints` in the user's terms, then run `lint --fix --json` for the ids.
- **A new project from `create`** ("a new Playwright project that checks sign-in, search and playback"): it starts managed, with the example test document and spec. Write the requested journeys as tests in a new document next to the specs they will need (`tests/<area>.test.yaml`), then Generate their code; delete `tests/example.spec.ts` and `tests/example.test.yaml` only after that, so the folder is never left without a test document. The project stays managed even when other projects in the repository are plain Playwright; write Playwright code only if the user asks for it.
- **Index an existing project** — see below.
- Show the drafts to the user. Set `status: confirmed` only for those they accept, as written or corrected. Only Plan adds tests, and anything it adds is a draft.

### Index an existing project

When the user wants an existing Playwright project managed this way (offer it when lint shows `testDocuments: []`), write tests for what its Playwright tests already check, then link the code to them. The Playwright tests must keep checking exactly what they did.

1. **Baseline.** Note `postman app project lint <folder> --json` (`playwrightTests`) and, if the user agrees, do a draft run, `postman app project run <folder> --json`, so you know which tests pass before anything changes.
2. **One test document per spec**, next to it: `tests/checkout.spec.ts` → `tests/checkout.test.yaml`. For a large project, do one spec at a time and show each before the next.
3. **One draft test per Playwright test**, read from its code, in the user's terms rather than the code's:
   - `goal` — what the Playwright test proves, one sentence; it may differ from the current title.
   - `preconditions` — what its `beforeEach`, fixtures and first steps set up: who is signed in, which data exists, which page.
   - `requiredOutcomes` — one per thing its assertions check, as a person would see it ("Order number is displayed", not `toBeVisible()`). Group the `expect`s that check one thing.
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

- For each test without code (`test_without_artifact`), or whose test changed, write or regenerate its Playwright test: titled with its `goal`, the `{ type: 'test' }` annotation with its id, the `preconditions` as setup, one `test.step('outcome: <outcome>')` per required outcome, and nothing a `constraint` forbids.
- Prove it: `lint --json` clean for the folder (apart from the `stale_artifact` or `hand_edited_artifact` this resolves), then a draft run, `postman app project run <folder> --test-id <id…> --json` (only the Playwright tests for those ids; after a push, `run <app test id> --test-id <id…>` does the same on the pushed version). Never edit a test document to match the code.
- Show the user, and once they agree, `lint <folder> --accept <id…> --json`.

## Heal — when a run fails

Start from the failed run's `summary.failures`; for a run id the user pastes, `postman app project report <folder|id> --run <runId> --json` returns the same `summary`. Each entry in `summary.failures` has `testIds`, `testStatus` (`draft` or `confirmed`), `failedOutcome` (the outcome whose step failed) and `tests`, the matching tests here, each with `goal`, `status`, `requiredOutcomes`, its `document` and `line`. Heal only failures whose test is `confirmed`; for a draft, report it in the test's words and suggest the user confirm the test. A failure with empty `tests` (no id, or a plain Playwright project) is not healed: explain it from its error and report, as for any Playwright test, and fix it only if the user asks.

1. **Re-check it the way a manual tester would:** from the test's statement, not the code, check in the browser whether the `goal` and the `failedOutcome` still hold in the app.
2. **It does not hold** — the app broke. Change nothing; report it in the test's words: "*goal*: *failed outcome* failed", what happened instead, and the run.
3. **It holds** — the app changed, the code is out of date. Read the app's recent commits or release notes to judge whether the change was intended, then regenerate the Playwright test, prove it with a draft run, and give it to the user; once they agree, `lint <folder> --accept <id> --json`. If the change looks unintended, report it as a probable app bug instead.
4. **It passes on retry, or fails on a timeout or network error** — report it as flaky or environmental; change nothing.

A repair may change how a test checks, never what it checks: removing or weakening a required outcome, or breaking a constraint, is reporting an app problem, not a repair. A repair never edits the test document.

---

## Critical Rules

1. **In a folder with test documents, a new Playwright test starts as a test.** For any request to add, write or create a test there, first write its test in a `*.test.yaml` (Plan), then the code from it (Generate). Never add Playwright code alone; it would only show up as `artifact_without_test`.
2. **Check for test documents first.** `postman app project lint <folder> --json`; with `testDocuments: []`, treat the folder as a plain Playwright project and do not apply this skill unless the user asks.
3. **In a folder with test documents, tests are the source of truth.** Change what is checked in the test document, with the user's confirmation, then regenerate the code; never edit a test document to match the code, and never set `status: confirmed` yourself.
4. **Accept only proven code.** `lint --accept` comes after a clean lint, a passing draft run and the user's agreement.
5. **A repair changes how a test checks, never what it checks.**

## Anti-patterns

- **Do not put secrets in a test document** — it is uploaded and shared with the workspace; refer to the environment variable instead.
- **Do not create a test document unasked**, or keep offering one after the user declined.
- **Do not weaken a test to make it pass** — removing or loosening a required outcome is reporting an app problem, not a repair.
- **Do not edit or reuse a test id** — history is keyed by it; `lint --fix` writes new ones.
- **Do not delete a test without retiring its id** — when the user removes a test, delete its entry and add its id to the document's `retired:` list, so it is never given to another test; then remove or relink the Playwright tests that carried it.
- **Do not write or edit `generated`** — only `lint --accept` writes it, and only after a passing draft run and the user's agreement.
- **Do not put `outcome:` steps inside helpers** — lint does not see them; write the step in the test's body and call the helper inside it.

## Verification

For Plan, state the drafts written and which the user confirmed. For Generate, state the tests the code was written for, the lint result and the draft run that proved it. For a repair, state the test id and goal it was checked against, the outcome that failed, and the draft run that verified it. For lint, state the problem count per folder, and for `--accept` the ids accepted, any refused with why, and `verifiedBy`.
