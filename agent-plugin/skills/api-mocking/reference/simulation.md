# Running code against a simulation

A simulation serves several mocks as one environment so the code under test
runs for real, over real HTTP, against stand-ins for the services it calls. It
exercises what stubbing the HTTP client skips (client configuration,
serialization, timeouts, retries) and failures the real services won't produce
on demand. Its `<name>.context.yaml` records what the code relies on about
those services and the evidence for each belief, so the next session starts
from what this one established.

A simulation can come before the code too. With the owner's published mock as
a member, requests sent to it test assumptions about that service before the
caller exists, so a wrong one changes the design instead of the code.

## Contents

- Rules
- Building it
- Running it
- Injecting failures
- Reading the log
- The context document
- Keeping it

## Rules

1. **The code under test runs for real, outside the simulation.** Members are
   only the services it calls; a run with the code as a member proves only the
   mock.
2. **Pull the owner's mock even when it's deployed.** Only members take
   conditions and appear in the log, and a private mock server wants a key the
   code won't send.

## Building it

1. **Reuse first.** Done when you've read `postman/simulations/` and either
   chosen a simulation that covers the services on this path, to extend where
   it's missing behavior, or found none.
2. **List the members:** the code's HTTP dependencies. Databases, queues and
   caches aren't members; run them locally. **api-discovery** finds calls made
   through shared code; ask about the repository by its `git remote` name,
   because a close name matches another repository. Done when each dependency
   on the path is listed.
3. **Get each member's mock** as SKILL.md's "Use a published mock first" and
   "Or build one" say. Point the member's `path:` at the folder
   `postman dependency add mock` wrote under `postman/.dependencies/`, or at
   your own under `postman/mocks/`. In a mock you build, answer `501` for calls
   this path doesn't make: a `404` reads to the caller like a real "not found".
   Answers from real records come from a dataset
   (`simulation run --dataset <path>`, see **datasets**). Done when every
   member has a mock and its origin is noted.
4. **Prefix each mock's `pm.state` keys with its name.** Members of a local run
   can read each other's keys, so two mocks storing `orders` overwrite each
   other. Done when no two members share a key.
5. **Check `origin:` on every member** in the `.sim.yaml`. A member without one
   is never matched under `--proxy`, so its traffic reaches the real service
   and the run intercepts nothing. `simulation create` copies the field from
   the mock's manifest, so editing the manifest alone won't fix it (the
   `.sim.yaml` reference has the field). Done when each member has an
   `origin:`.

## Running it

The run is a server that never exits. Start it in the background with its log
in a file:

```bash
postman simulation run postman/simulations/checkout-dev.sim.yaml --proxy --output ndjson > sim.ndjson 2> sim.err &
```

`--proxy` answers for the dependencies' own hostnames, so nothing about the
code changes for the run (no base URL, config file or SDK host), and an
internal hostname with no DNS record works. `--port` instead puts every member
on one local port, addressed by its routeKey: use it for a client with no proxy
setting, or to call a member's control routes yourself.
`postman simulation run --help` has the flags and what the caller's process
needs to reach the proxy; take them from there. A CLI without
`postman simulation` is too old: update it (**workspaces**' "Install the CLI").

It's up when `sim.ndjson` has a `listening` event; a start-up error, a busy
port among them, is in `sim.err`. Stop it with
`pkill -INT -f "simulation run .*<file>.sim.yaml"`, and restart after a mock
edit.

## Injecting failures

Choose failures from the outcome the user needs to understand. A failure
before a write, a timeout after a write that may have completed, and a failure
during compensation expose different risks: lost work, duplicate writes,
unreleased resources. Isolate one failure to attribute the result; combine
failures, or model partial completion, when the question depends on their
interaction. The injection must represent the event under investigation:
delaying a response alone doesn't show whether a write completed before the
timeout.

| Failure | How |
| --- | --- |
| Unreachable | Point its base URL at a port nothing listens on. Needs the one-port run, since under `--proxy` the base URLs are the point. |
| Hanging | Give its member a `latency` condition longer than the client's timeout. A client with no timeout is the finding: Node's `fetch` waits about five minutes, so report it rather than wait. |
| An error with a JSON body | The `error` condition. |
| An error with an HTML body, as proxies send | A copy of its mock whose default handler answers `500` with HTML. No condition does this. |

Only `overrides.conditions` on a member change it: members always serve their
default handler and ignore `x-mock-scenario`, and a `scenarios` entry with only
a `path`, as the Postman app writes, does nothing. The `.sim.yaml` reference
lists the conditions.

An injected failure never reaches the mock and isn't logged, so judge it by
what the caller did, and read the other members' requests for side effects,
such as stock reserved and never released.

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
"works"). Read the context-file reference before writing to it.

## Keeping it

Commit your own mocks, the `.sim.yaml`, its context document and what
`postman dependency add` changed, so CI and the next session rerun it in one
command. Leave out `postman/.dependencies/`, which **api-discovery**'s
dependency rules restore, and `sim.ndjson`, which logs headers and bodies
beyond common auth fields as sent. In CI,
`postman collection run <collection> --simulation <file> --port <n>` starts
and stops the simulation around a collection run.

`simulation push` uploads every member to the workspace; it fails on a pulled
member, which keeps its owner's `id:`, so copy that one to `postman/mocks/` and
delete the line. `simulation deploy` serves it at a URL; a local run needs no
deploy. Both follow **api-engineer**'s Autonomy.
