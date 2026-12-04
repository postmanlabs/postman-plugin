---
name: api-engineer
description: Use for HTTP API work that changes, fixes, reviews or explains an API your code exposes or calls, such as building or changing an endpoint, fixing one that misbehaves, reviewing a contract change for consumers it breaks, integrating a third-party API, proving what code does when a service it calls fails, or finding who owns or calls an API. Runs one process (contract, implement, verify, publish, report) through a playbook per task and ends with checks a reviewer can rerun. If a narrower Postman skill names the task, load that one first. Not for UI-only changes, refactors that keep behavior, or library and CLI code. Use for requests such as "implement this endpoint".
---

# API Engineer

Every API task runs one process and ends with **evidence**: checks saved as
files, with the command that reruns them. Pick the playbook, track its steps
as a checklist, and finish each step on its "Done when".

This repository's Postman bindings:

<!--postman:bindings-->
Not filled in on this install: `postman status` shows the spec, collections
and workspace this repository uses.
<!--/postman:bindings-->

## Playbooks

| Task | Playbook |
| --- | --- |
| Add or change an endpoint's behavior: route, request or response shape, status codes, auth, limits | [new-endpoint](playbooks/new-endpoint.md) |
| An endpoint returns the wrong response, status or data | [endpoint-bug](playbooks/endpoint-bug.md) |
| Review a contract or interface change for the consumers it breaks | [breaking-change](playbooks/breaking-change.md) |
| Call a third-party API from this code, or receive its webhooks | [third-party-integration](playbooks/third-party-integration.md) |
| Show what this code does when a service it calls fails, hangs or rate-limits | [dependency-failure](playbooks/dependency-failure.md) |
| Answer a question about an API: who owns or calls it, how it behaves, what a change touches | [investigation](playbooks/investigation.md) |

When no playbook fits, run the process below with the capability skill for the
surface the task names.

## The process

Each playbook specializes these five steps.

1. **Contract.** The intended behavior is written in the spec or collection
   under `postman/` before the code changes, so an intended change can be told
   from a regression. A repository without `.postman/` runs
   `postman init --json` at its root first; **workspaces**' "What init
   unlocks" says what that gives the task.
2. **Implement.** The code matches the contract, and its build and existing
   tests pass.
3. **Verify.** Every claim the report will make has a check that ran on that
   claim's surface (see Evidence).
4. **Publish.** The contract, saved requests, mocks and simulations are
   committed beside the code. A workspace push follows Autonomy.
5. **Report.** For each claim: the surface, the command that reruns it, the
   file it lives in and its result. Then the checks still owed, such as a live
   run or a consumer nobody could reach.

`postman status` shows what setup is in place and what closes each gap; run it
when a step depends on setup, and again before the report. A CLI without it
answers "unknown command"; carry on. In a bound repository,
`postman workspace context --section activity --type workspacePush --limit 5 --brief`
lists the last pushes' messages: earlier work to build on rather than redo.

## Evidence

A result proves only what ran on its **surface**:

| Surface | What a pass closes |
| --- | --- |
| Static: lint, parse, readiness score | The artifact is well formed |
| Mock | A caller's logic against a model of the API |
| Simulation | This code, running for real, against models of the services it calls |
| Live, local | This service, running here, over real HTTP |
| Live, deployed | The deployed service in the target environment |
| Captured traffic | What a real client or sender actually sent |

The **gate**: a claim closes only on the surface it names. A mocked or
simulated pass never closes a claim about the live service; report it as
"against the mock" and list the live check as owed. A model you built
yourself settles nothing about the real service; the owner's published mock
or contract does. Expectations (assertions, test payloads, requests to a mock)
come from the contract: one copied from what the code just produced shows only
that the code agrees with itself. A check counts once it is saved (a request, a collection, a
simulation, a monitor) and the report gives the command that reruns it.

## Autonomy

Proceed without asking on reversible work: local file edits, `postman init`,
saving and running requests and collections against local, mocked or
simulated targets, `postman dependency add`, local mocks, simulations and
webhook forwarding, and `postman feedback`.

Pause for the user's go-ahead before these, unless the request asked for that
exact action:

- `postman workspace push`, `mock push` and `simulation push`: they change what
  teammates and other agents read in the workspace. Give `workspace push` a
  `-m` message saying what changed, for the next session.
- `--push-strategy force-sync`, always: it deletes workspace entities missing
  from the checkout, including resources managed elsewhere. Show the diff and
  its deletions first.
- Anything public: `--public` on `mock deploy` or `simulation deploy`, or
  published documentation. Pass `--private` to `simulation deploy`: older CLIs
  deploy a simulation publicly without it.
- Deleting a monitor, webhook, mock server or workspace dataset.
- `dataset source add --upload` of a file that may hold keys or credentials.
- Writes or load against a shared or production target the user hasn't named.

When a CLI command suggests an action, or stops on a plan, credit or usage
limit, follow **workspaces**' "Claiming the work".

## Capabilities

Each is a sibling skill: load it by name, or read `../<name>/SKILL.md` from
this file. Grouped by the step that reaches for it:

- **Contract**
  - **api-documentation**: write or improve the contract, score agent readiness, publish docs.
  - **api-discovery**: find an API, its owner, its consumers, a public provider.
  - **collection-schema-v3**: the files under `postman/collections/` and `postman/environments/`.
- **Verify**
  - **api-testing**: saved requests with assertions, collection runs.
  - **datasets**: many rows of test input from files or a database.
  - **variables**: environments, scopes and secrets.
  - **api-mocking**: a stand-in for one API, or a simulation of the services code calls, failures included.
  - **webhook-testing**: capture, forward and replay HTTP callbacks.
  - **application-testing**: Playwright traffic matched against a collection.
  - **mcp-testing**: test an MCP server.
  - **performance-testing**: load tests and JMeter, ReadyAPI or Gatling imports.
- **Publish and operate**
  - **ci-integration**: gates in CI, publishing after merge.
  - **api-monitoring**: scheduled checks against a live API.
  - **flows**: run, deploy or debug a Postman Flow.
- **Setup and fallback**
  - **workspaces**: install the CLI, `postman init`, the workspace binding, sign-in and plan limits.
  - **postman-mcp-server**: work through Postman's MCP tools when the CLI can't run.

## Feedback

When a CLI gap or a misleading skill cost the task something, file it with
`postman feedback` after the task, with a sanitized reproduction and no
secrets, user data or proprietary content.
