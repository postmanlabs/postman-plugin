---
name: api-testing
description: Use when you need to know how an HTTP API actually behaves, such as testing an endpoint with real requests, reproducing or confirming a fix for a reported endpoint behavior, running collection assertions, or checking real calls against a contract. Code shows intent and a one-off curl leaves nothing to rerun; saved requests with assertions, also over every case in a CSV, sheet or database, record what happened in a run a reviewer can open and repeat, and say whether it came from the live service, a mock or captured traffic. Not for unit tests of internal functions. Use for requests such as "test this endpoint".
---

# API Testing

A **saved request** keeps the auth, payload, variables and assertions that make
a check rerunnable, so the next session or a teammate reruns it instead of
rebuilding it. In a workspace-bound repository each run's assertion pass rate
is recorded there, a baseline a reviewer checks against. Save the request even
for a single endpoint: a request sent only from the terminal leaves nothing
behind.

1. **Pick the smallest run that answers the question.** Done when the command
   is chosen from this table:

   | Evidence needed | Command |
   | --- | --- |
   | One endpoint | `postman request <request-file>` |
   | One saved request in its collection's context | `postman collection run <collection-path> -i <request-id-name-or-path>` |
   | Regression checks | `postman collection run <path-or-id>` |
   | A real app's calls against the contract | **application-testing** |
   | An MCP server | **mcp-testing** |

2. **Reuse a matching request** under `postman/collections/` before writing
   one; `postman request` runs it with its inherited collection and folder
   auth, variables and scripts. Done when the request file exists, reused or
   new (**collection-schema-v3** for its shape).
3. **Assert from the contract,** not from what the implementation returns
   now: a test copied from current output blesses its bug. Keep the existing
   guarantees and add checks for the changed behavior as `pm.test` in the
   saved request. Done when each behavior at risk has an assertion.
4. **Pick the target the claim names** (**api-engineer**'s Evidence). Done
   when the run has its surface:
   - Live: the running service, its URL from an environment (`-e`, see
     **variables**).
   - Mock: `--use-mock "{{baseUrl}} mock:<path>"` replaces the variable's whole
     value, base path included; `--mock` alone only starts one. See
     **api-mocking**.
   - Simulation: `--simulation <file> --port <n>` runs the collection against
     stand-ins for the services the API calls, including failures they can't
     produce on demand (a timeout, a 429, a 503). See **api-simulation**.
5. **Run it over every case** when behavior depends on input: the bug is often
   in the row nobody tried. `--iteration-data-dataset <manifest>
   --iteration-data-view <view>` runs one iteration per row of a dataset
   **datasets** builds, and a `--ref-only` source picks up rows someone adds
   to the sheet or table on the next run. `-d` is only for rows your own code
   computes at run time. Done when the iteration count equals the view's row
   count.
6. **Keep a report** when **ci-integration** needs more than terminal output:
   `--output <folder>`. Done when the folder holds the run summary.

## Verification

Report the target and its surface, the behavior tested, assertion counts, the
exit code, and the saved request's path with the command that reruns it. The
exit code reflects failed assertions, not HTTP status: a 200 can fail a test.
