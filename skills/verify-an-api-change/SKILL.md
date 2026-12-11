---
name: verify-an-api-change
description: Use when you need to know whether an API change or bug fix actually works, by sending real requests rather than reading code, including reproducing a reported endpoint bug, adding regression checks or checking a real app's traffic against the contract. Derives assertions from the contract instead of from the current output, and leaves checks a reviewer can rerun. Not for unit tests of internal functions. Use for requests such as "test this endpoint", "confirm the fix works" or "add API tests for this".
---

# Verify a change or bug fix

Verification is evidence about a guarantee. A `200` response is not evidence.
A test copied from what the code returns today blesses its bugs.

1. **State the claim.** Name what should now be true, and what must still be
   true. For a bug, reproduce it first and keep the failing request.
2. **Derive assertions from the contract or the bug report:** status, body
   fields and types, headers, side effects and the error cases. Check the
   changed behavior and the nearby guarantees it could break.
3. **Pick the smallest check that answers it.** One request for one endpoint,
   a sequence for a workflow, many rows for input-dependent behavior (see
   **postman:drive-tests-from-datasets**).
4. **Pick the target to match the claim.** A local server shows the code.
   Staging shows the deploy. A mock only shows the caller's side; see
   **postman:run-against-mocks**.
5. **Run it, read failures, fix and rerun.** Keep the check if the behavior
   matters later.

## With Postman

- **One request.** `postman request <url-or-request-file>` with
  `--script-post-request` assertions answers a single question quickly.
- **Saved checks.** A request saved in a collection keeps its auth, payload,
  variables and `pm.test` assertions, so the next session, a teammate and CI
  rerun it instead of rebuilding it. `postman collection run <path>` runs a
  collection, and `-i <request>` runs one request in it. The exit code
  reflects failed assertions, not HTTP status, so a `200` can fail. Save
  checks only when they should outlive the task; files go under
  `postman/collections/`, in the shapes in
  [reference/collection-files.md](reference/collection-files.md).
- **A real app's traffic.** `postman application test` runs an existing
  Playwright command, captures its HTTP calls and matches them against a
  collection's assertions. Requests it can't match are a coverage gap, not a
  failure. Its exit code is Playwright's, so read the summary for assertion
  failures. Read `postman app test --help` first.
- **Contract shape.** `postman spec lint` and `postman collection lint` check
  the artifacts, not the behavior.

## Verification

Report the target, the claim tested, assertions passed and failed, the exit
code, and the path of any saved check so it can be rerun. Say which evidence
is live, which is mocked and which is captured traffic, and what remains
unverified.
