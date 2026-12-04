---
name: ci-integration
description: Use when adding API tests, structural or governance lint, or AI-readiness gates to CI, or publishing reviewed API artifacts to a Postman workspace after merge. Makes contract checks repeatable, over the committed rows developers run, and separates validation from shared workspace changes. Use for requests such as "run this collection on every PR".
---

# CI Integration

A PR carries its API checks beside the code change, and CI reruns them apart
from the author's session. A committed `.postman/resources.yaml` gives CI the
author's context: the collections, environments and workspace the change
belongs to, so `workspace lint` and `workspace push` reach the bound workspace
with no ID in the workflow, and a signed-in gate records its pass rate beside
the author's runs. With no collection yet there is nothing to gate on:
**api-testing** builds one. The author's passing tests don't show cross-service
compatibility; **api-discovery** finds the consumers a gate should cover.

1. **Pick each gate by the guarantee it establishes.** Done when each gate in
   the workflow maps to one row:

   | Guarantee | Gate |
   | --- | --- |
   | Saved behavioral assertions pass | `postman collection run <path-or-id>` |
   | A collection's structure and style are valid | `postman collection lint <path> -f error` |
   | A spec meets workspace governance rules | `postman spec lint <spec> --workspace-id <id> -f error` |
   | Workspace entities and bindings pass lint and governance | `postman workspace lint -f error` |
   | Agent consumability meets a threshold | `postman collection ai-readiness <path> --min-score <n>`, or the spec form (**ai-readiness**) |

   Collection lint applies no organization governance, and workspace lint
   applies the rules configured for that workspace without authoring them;
   confirm the intended rules exist before claiming compliance.
2. **Keep gates distinct and failing.** A failed build should name behavior,
   structure, governance or readiness. `-x`/`--suppress-exit-code` removes the
   gate. A run of a local collection under `postman/collections/` supports only
   the `cli` reporter: `-r junit` or `-r html` exits 1 without running
   anything. Keep its report with `--output <folder>` (a YAML run summary and
   per-request executions) as a build artifact. `--bail` trades the full
   failure inventory for an earlier signal. Done when every gate exits nonzero
   on failure.
3. **Pick the target.** Restore declared dependencies with
   `postman dependency install` when tests use them. A mock checks behavior
   under a model; a live run sends real requests and can write data, so a PR
   gate uses an isolated target and credentials. Done when each gate names its
   target and surface.
4. **Run over the rows developers run.** A committed dataset view
   (`--iteration-data-dataset <manifest> --iteration-data-view <view>`, see
   **datasets**) reads source files from the checkout, so a fixture change is
   tested with no collection edit, and file datasets run signed out. Commit
   each `--ref-only` path relative to the manifest. Prefer file fixtures to a
   live database: a database source needs a sign-in, a paid plan and
   `env:<NAME>` credentials read from `POSTMAN_VAULT_<NAME>` in the CI secret
   store. A view with no rows still runs one iteration, so the job checks the
   row count. Done when the job's iteration count matches the view.
5. **Authenticate only the jobs that need the workspace.** Supply
   `POSTMAN_API_KEY` from the CI secret store, then
   `postman login --with-api-key "$POSTMAN_API_KEY"`. A local-only gate runs
   without it, but its pass rate stays in the job log. Command-specific API-key
   flags don't replace login across lint and push. Unresolved bindings go to
   **workspaces**, request credentials to **variables**.
6. **Publish only the merged branch, after its checks pass.**
   `postman workspace push -y` changes shared context; a PR-triggered push
   publishes an unmerged contract. `-y` makes it noninteractive and authorizes
   no wider scope. The normal prepare phase assigns IDs to new entities, so
   `--no-prepare` can leave additions unpublished. Keep the default
   create/update strategy: `--push-strategy force-sync` deletes workspace
   entities absent from the checkout, including resources managed elsewhere,
   and enabling it is a pause in **api-engineer**'s Autonomy.

## Verification

Validate the workflow's event conditions and secret references, then report
which gates ran, their targets and each result. Keep a locally checked
workflow apart from an observed CI run. For publication, report the merge
trigger, push strategy, created and updated entities, and conflicts; a green
job alone doesn't show the artifacts became available.
