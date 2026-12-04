---
name: api-simulation
description: Use when you add or change code that calls other services and need to run it, test it, prove a fix or reproduce an upstream failure (timeouts, 5xx, 409, 429) end to end, locally or in CI, without the real services because they're unreachable, need credentials, cost money, have side effects or don't exist yet. Also use it to answer what happens to a request, or the data it writes, when a service it calls is down, slow or erroring ("what happens to a booking if the email service is down?"). Runs services, frontends, tests or demos against stand-ins for their HTTP dependencies, optionally backed by file or database records, served locally or at a deployed URL. A `postman/simulations/` directory is itself a reason to load it, even if nobody says mock or simulation. To give a frontend or another team a stand-in for an API, use api-mocking. Covers `postman simulation`.
---

# API Simulation

A simulation serves several mocks as one environment so the code under test
runs for real, over real HTTP, against stand-ins for the services it calls.
It exercises what stubbing the HTTP client skips (client configuration,
serialization, timeouts, retries) and failures the real services won't
produce on demand. Its `<name>.context.yaml` records what the code relies on
about those services and the evidence for each belief, so the next session
starts from what this one established.

A simulation can come before the code too. With the owner's published mock as
a member, requests sent to it test your assumptions about that service before
the caller exists, so a wrong one changes the design instead of the code. A
mock you built yourself encodes your own guess, and probing it settles
nothing.

`postman simulation` needs CLI 1.70.0 or later (`postman --version`).

## Rules

1. **The code under test is never a member.** It runs for real, or the run only
   proves the mock.
2. **Pull the owner's mock even when it's deployed.** Only members take
   conditions and appear in the log, and a private mock server wants a key
   your code won't send.

## Building it

1. **Reuse first.** Done when you've read `postman/simulations/` and either
   chosen a simulation that covers the services on this path, to extend where
   it's missing behavior, or found none.
2. **List the members:** the code's HTTP dependencies. Databases, queues and
   caches aren't members; run them locally. **api-discovery** finds calls made
   through shared code; ask about the repository by its `git remote` name,
   because a close name matches another repository. Done when each dependency
   on the path is listed.
3. **Get each member's mock** with **api-mocking**, which looks for the owning
   team's published mock first (signed in only; signed out, record that the
   owner search was skipped). Add one you don't own with
   `postman dependency add mock <name-or-id>`, which writes it under
   `postman/.dependencies/`, and point the member's `path:` there. In a mock
   you build, answer `501` for calls this path doesn't make: a `404` reads to
   the caller like a real "not found". Answers from real records come from a
   dataset (`simulation run --dataset <path>`, see **datasets**). Done when
   every member has a mock and its origin is noted.
4. **Prefix each mock's `pm.state` keys with its name.** Members of a local run
   read each other's keys (CLI 1.73.0), so two mocks storing `orders`
   overwrite each other.
5. **Check `origin:` on every member** in the `.sim.yaml`. A member without one
   is never matched under `--proxy`, so its traffic reaches the real service
   and the run intercepts nothing. `simulation create` copies the field from
   the mock's manifest, so editing the manifest alone won't fix it
   ([reference/sim_yaml_schema.md](reference/sim_yaml_schema.md)). Done when
   each member has an `origin:`.

## Running it

The run is a server that never exits. Start it in the background with its log
in a file:

```bash
postman simulation run postman/simulations/checkout-dev.sim.yaml --proxy --output ndjson > sim.ndjson 2> sim.err &
```

`--proxy` answers for the dependencies' own hostnames, so nothing about the
code changes for the run (no base URL, config file or SDK host), and an
internal hostname with no DNS record works. `--port` instead puts every member
on one local port, addressed by its routeKey: use it for a client with no
proxy setting, or to call a member's control routes yourself.
`postman simulation run --help` has the flags and what the caller's process
needs to reach the proxy; take them from there.

It's up when `sim.ndjson` has a `listening` event; a start-up error, a busy
port among them, is in `sim.err`. Stop it with
`pkill -INT -f "simulation run .*<file>.sim.yaml"`. Nothing reloads: restart
after a mock edit.

To show what the code does when a member fails, follow
[reference/failures.md](reference/failures.md).

## Reading the log

A passing test command doesn't show the dependency path ran: read
`sim.ndjson`. A member with no `request` events isn't wired, or isn't on this
path. Some answers come from the simulation and mean wiring, not code:

- `404 Unknown simulation member`, on a one-port run: a base URL lost its
  routeKey, or a client sent the wrong `x-mock-slug`.
- `501`, or a generated mock's `404 Endpoint not defined`: a call the mock
  doesn't model yet.
- `502 Proxy error`: the member's process died, usually an async throw in a
  mock without `interceptRequests: true`. It stays down until you restart; run
  that mock alone with `postman mock run` to see why.

## The context document

Read the claims in `<name>.context.yaml` that bear on the task before
investigating the services, and judge whether their evidence still applies.
After the run, write back what it established: for each claim it settled or
contradicted, its `status`, the `verification` done and the `source` to
recheck it against. Keep existing claims and their evidence, unresolved ones
included. Scope each claim to what ran ("held in the scenarios run", not
"works"). Read [reference/context_file.md](reference/context_file.md) before
writing to it.

## Keeping it

Commit your own mocks, the `.sim.yaml`, its context document and what
`postman dependency add` changed, so CI and the next session rerun it in one
command. Leave out `postman/.dependencies/` (`postman dependency install`
restores it, and a copy goes stale) and `sim.ndjson` (headers and bodies
beyond common auth fields are logged as sent). In CI,
`postman dependency install` needs `POSTMAN_API_KEY`, and
`postman collection run <collection> --simulation <file> --port <n>` starts
and stops the simulation around a collection run.

`simulation push` uploads every member to the workspace; it fails on a pulled
member, which keeps its owner's `id:`, so copy that one to `postman/mocks/` and
delete the line. `simulation deploy` serves it at a URL; a local run needs no
deploy. Both follow **api-engineer**'s Autonomy.

## Verification

Claim a pass only after the code under test ran and you observed the expected
response or state change, with the members' requests in the log as proof the
path ran; for an injected failure, the caller's outcome. A pass is "against
the simulation" (**api-engineer**'s Evidence): say what still needs the real
service, and where each mock came from, including when the owner's was
skipped. Done when the context document holds what the run established.
