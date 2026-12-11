---
name: add-api-checks-to-ci
description: Use when API tests, contract or governance lint, breaking-change or AI-readiness checks should run on every pull request, or when reviewed API artifacts should be published after merge. Keeps each gate's failure telling you what kind of regression it is, runs against a safe target, and publishes only what was merged. Use for requests such as "run these API tests on every PR", "fail the build if the spec breaks our rules" or "push to our Postman workspace after merge".
---

# Wire API checks into CI

A CI gate reruns the author's checks without the author. It is only useful if
it fails for the right reason and says which reason.

1. **One gate per guarantee:** behavior (tests), structure (lint), governance
   (team rules), readiness (agent consumability). A failed build should say
   which kind broke.
2. **Keep failures failing.** Don't swallow non-zero exits.
3. **Pick a safe target.** Tests send real requests and may write. Point PR
   gates at an isolated environment or a mock, with credentials from the CI
   secret store.
4. **Test the same data developers test locally.** Use committed fixtures,
   not a CI-only copy.
5. **Keep the evidence.** Upload reports as build artifacts.
6. **Publish only after merge.** A publish step on pull requests shares
   unreviewed contracts.

## With Postman

| Guarantee | Gate |
| --- | --- |
| Saved assertions pass | `postman collection run <path>` |
| Collection structure is valid | `postman collection lint <path>` |
| Spec meets the team's rules | `postman spec lint <spec>` with the workspace |
| Workspace files and bindings are valid | `postman workspace lint` |
| Agents can use the API | `postman collection ai-readiness` or `postman spec ai-readiness` with `--min-score` |

- `-x` (`--suppress-exit-code`) removes the gate. Don't use it.
- A local collection run supports only the `cli` reporter. Keep its results
  with `--output <dir>` and upload that folder.
- `postman dependency install` restores other teams' collections and mocks
  that the tests use. `postman collection run <collection> --simulation
  <file>` starts a simulation around a run; see **postman:run-against-mocks**.
- Sign in only in jobs that need workspace resources, with
  `postman login --with-api-key "$POSTMAN_API_KEY"` from the CI secret store.
- After merge, `postman workspace push -y` publishes the reviewed artifacts.
  Keep the default strategy. `--push-strategy force-sync` deletes workspace
  items missing from the checkout, so get those deletions approved first.
- Read each command's `--help` for flags in the installed CLI.

## Verification

Check the workflow's triggers and secret names, then report which gates ran,
against what target, and each result. Keep a workflow you only read apart from
a run you watched. For publishing, report the trigger and what was pushed.
