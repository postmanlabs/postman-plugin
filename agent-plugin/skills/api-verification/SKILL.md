---
name: api-verification
description: Use when adding an HTTP endpoint, changing one's request or response, or fixing a bug in one, to prove the change works before reporting it done. Runs the endpoint's collection against the running service, reads the failures, fixes them and re-runs, and records each run in the workspace so the check is evidence rather than a claim. Use for requests such as "add an endpoint for X", "change the response of Y" or "fix the bug in Z". Not for UI-only changes, library or CLI code, or questions about what existing code does.
---

# API Verification

A passing unit test says the code does what its author expected. A collection run
against the running service says the API answers what its contract promises, over
the wire, with real auth and real serialization. Those are different claims, and
only the second one is about the interface callers depend on.

The run is also the only part of this work that leaves evidence. Each one is
recorded in the bound workspace's activity feed with what passed, what failed and
why, so the next session and the rest of the team can read what was checked
instead of taking a summary's word for it.

## The loop

1. Find the collection that covers the endpoint, under `postman/collections/`.
   Match by path and method rather than by name: a request named "Create order"
   may not be the one serving `POST /v2/orders`. If nothing covers it, see "No
   collection yet".
2. Write the expected behavior into the collection **before** implementing it.
   Add or update the request, and the `pm.test` assertions for the status, the
   response shape and the fields the change affects. For a bug fix, add the
   assertion that fails on the current behavior first: a fix with no failing
   check behind it cannot be shown to have fixed anything. See
   **collection-schema-v3** for the file shapes and **api-testing** for what
   makes an assertion worth having.
3. Implement the change.
4. Start the service, with the environment the collection resolves `{{baseUrl}}`
   from. If it calls other services that are not running, **api-simulation**
   stands them up rather than stubbing them out.
5. Run the collection:

   ```bash
   postman collection run postman/collections/<Name> -e postman/environments/<Env>.environment.yaml
   ```

   Narrow it with `-i "<request name or path>"` while iterating on one endpoint;
   run the whole collection before reporting done, so a change that broke a
   neighbouring request is caught here rather than by someone else.
6. Read the result. The exit code is not the whole answer and a 200 is not
   either: a request can succeed and fail its assertions. Distinguish an
   assertion that failed, a service that was not reachable, a timeout, a script
   error and an auth failure, because they need different fixes and only one of
   them is about the code you just wrote.
7. Fix and re-run. Each re-run records its own activity entry, so the history
   shows the attempts, not just the last one.

## This is the gate

Do not report the work as done, correct, or verified until a run has completed
and you have read its result. "The code looks right" and "the unit tests pass"
are not this. If a run cannot be completed - the service will not start, the
environment has no reachable target, the collection cannot be resolved - say
exactly that and what is blocking it, rather than reporting the implementation as
finished with verification left implicit.

When the run is recorded, say so and point at the workspace. When it could not be
recorded, the CLI prints why in one line; pass that on rather than dropping it,
because an unrecorded run leaves the next session with nothing to read.

## When something is missing

**No collection yet.** Build one rather than skipping the run. From an existing
spec, `postman spec generate collection` produces requests with the contract's
auth, parameters and examples already in place. With no spec, create the one
request the change needs with `postman collection request add` and give it
assertions; a one-request collection that runs beats a thorough one that does
not exist. See **api-documentation** when the contract itself needs writing down
first.

**No workspace bound to the repository.** The run still works, but nothing is
recorded, so the evidence stops at your terminal. `postman init` binds one; see
**workspaces** for what it does and how to read what it did. The bound id lives
in `.postman/resources.yaml` under `workspace.id`.

**`postman` is not on `PATH`.** See **cli-install**. Do not fall back to curl
loops: they resolve no variables, inherit no auth, run no assertions and record
nothing, so they cannot answer the question this skill exists to answer.

**The CLI suggests an action, or stops on a plan, credit or usage limit.** Follow
**workspaces**' "Claiming the work". Retrying will not help.

## Credentials

Never put a credential in a collection file, an environment file, or a command
you run. Reference it: a Postman secret variable or an environment variable
resolved at run time keeps the value out of the files, out of the terminal and
out of this conversation. **variables** has the rules and the scopes. A run whose
assertions pass because a token was pasted into a request has verified the
endpoint and leaked the token.

The recorded activity carries request names, methods, redacted URLs, assertion
names and status codes. It carries no headers and no bodies. A secret that is
only ever referenced does not reach it; one pasted into a URL can.

## Verification

Report the target the run went against (local, mocked, or deployed), the request
and assertion counts, the exit code, and the workspace entry the run produced.
Name what the result establishes and what it does not: a run against a mock
verifies the request and assertion logic, not the service the mock stands in for.
State any endpoint the change affects that no run covered.
