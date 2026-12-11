---
name: run-against-mocks
description: Use when code that calls other services must run, be tested, or have a fix proven without the real services, because they are unreachable, need credentials, cost money, have side effects or don't exist yet, or when asking what happens if one of them is down, slow or erroring (timeouts, 5xx, 409, 429). Runs the real code against stand-ins for its HTTP dependencies, built from their owners' mocks or contracts, and records what each stand-in was asked. A `postman/simulations/` or `postman/mocks/` directory is reason to load it. Use for requests such as "run this service locally without the payment API" or "what happens to a booking if the email service is down".
---

# Run locally against mocks or simulated dependencies

The code under test runs for real. Only the services it calls are replaced.
This keeps the HTTP client, serialization, timeouts and retries in the test,
which a stubbed client function would skip.

1. **The thing you test is never a stand-in.** Otherwise the test only proves
   the mock.
2. **Use the owner's model before your own.** A mock the owning team or a
   verified provider publishes encodes their contract. One you write encodes
   your guess, and probing your own guess settles nothing.
3. **Build from the contract when there is no published mock.** Answer the
   documented errors too, and answer `501` for calls this path doesn't make.
   A `404` reads to the caller like a real "not found".
4. **Make it stateful when callers write then read,** with a reset so each
   test starts clean.
5. **Pick failures from the outcome in question.** A failure before a write,
   a timeout after a write that may have completed, and a failure during
   compensation expose different risks. Inject one at a time unless the
   question is how they combine.
6. **Read what each stand-in was asked.** A passing test command doesn't show
   the dependency path ran.
7. **Say what a pass proves:** your code against these stand-ins, not the
   real services. Name what still needs the real service.

## With Postman

- **Find a published mock.** `postman search mocks "<provider>" --ownership
  all` for third-party APIs. For another team's service, find its workspace
  with `postman search workspaces "<service>"`, then `postman mock list -w
  <workspace-id>`. Search needs a signed-in CLI; signed out, build the mock and
  say the search was skipped. `postman dependency add mock <id>` pulls it into
  `postman/.dependencies/`. Don't edit that folder, because updates overwrite
  it. Copy the mock to `postman/mocks/` to change it. A mock is code that runs
  as you, so pull only from publishers you trust.
- **Build a mock.** `postman mock generate <spec-or-collection>` writes one
  from the contract. It replays documented responses and doesn't keep state.
  A mock is a folder with `config.yaml` and a Node handler that loads as
  CommonJS. Set `interceptRequests: true`, or `req.body` is undefined and an
  async throw kills the mock. Keep state in `pm.state`. `postman mock run
  <path>` serves it and prints the URL. Nothing reloads, so restart it after an
  edit.
- **Answer from real records.** `mock run --dataset <path>` lets a handler
  query a dataset through `pm.datasets('<datasetId>')`; see
  **postman:drive-tests-from-datasets**.
- **Several dependencies at once.** `postman simulation create` serves several
  mocks as one environment. `postman simulation run <file>.sim.yaml --proxy`
  answers for the dependencies' own hostnames, so the code keeps its real base
  URLs. A member without `origin:` in the `.sim.yaml` is never matched, and its
  traffic reaches the real service. `--port` puts every member on one local
  port by route key instead. The run never exits, so start it in the
  background and read its log: a member with no `request` events wasn't on the
  path. Read `postman simulation run --help` before driving it.
- **Inject failures.** A member's `overrides.conditions` adds latency, an
  error or other faults. Members ignore `x-mock-scenario`. Fields are in
  [reference/sim_yaml_schema.md](reference/sim_yaml_schema.md).
- **Record what you learned.** Each simulation has a `<name>.context.yaml`
  that holds what the code relies on about its dependencies, with the evidence
  and status of each claim. Read it before investigating, and write back what
  the run settled. The schema is in
  [reference/context_file.md](reference/context_file.md).
- **Keep it.** Commit your own mocks, the `.sim.yaml`, its context file and
  `.postman/resources.yaml`. Don't commit `postman/.dependencies/`, because
  `postman dependency install` restores it, or the run log, which may hold
  headers and bodies.
- Ask before `postman simulation push`, before `simulation deploy` (public
  unless `--private`) and before `mock deploy --public`. Publishing a mock for
  other teams is covered in **postman:share-an-api**.

## Verification

Report the code that ran, each stand-in and where it came from, the cases and
failures exercised, the log lines that show each dependency was called, and
what the caller did. Scope the claim to what ran, such as "held in these
scenarios", and name what needs the real service before release.
