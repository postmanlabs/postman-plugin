---
name: set-up-api-checks-and-alerts
description: Use when an API should be checked on a schedule and someone alerted when it breaks (uptime, contract tests that catch a provider or deploy changing the contract, a private API inside a network), when an API workflow has to run on a set schedule, or when changing or running an existing Postman Monitor. Checks the guarantees users depend on rather than a bare 200, from places that tell an outage from a network problem. Use for requests such as "check this API every five minutes", "alert us if checkout breaks", "tell us if the provider changes its API", "run this sync every night" or "monitor our internal API".
---

# Set up checks and alerts

A scheduled check is only as good as what it asserts and where it runs. A
health endpoint that returns `200` while checkout is broken alerts nobody.

1. **Check what users depend on.** Use the critical flows with assertions on
   status, body and latency. Contract tests suit a schedule best: they assert
   the response shape, fields and errors callers rely on, so a deploy or a
   provider that changes the contract fails the next run. Reuse tests that already exist; see
   **postman:verify-an-api-change**.
2. **Keep it safe to repeat.** A check that writes data runs every few
   minutes, so use test accounts, clean up, or stick to reads.
3. **Pick cadence and time zone** from how quickly someone must know. Pick
   locations from where users are. Two locations tell a regional network
   problem from an API outage.
4. **Reach private APIs from inside.** A target that isn't public needs a
   runner inside its network.
5. **Use the same scheduler for recurring workflows.** A collection that
   runs a sequence of API calls, such as a nightly sync or a cleanup, runs on
   a schedule the same way, with assertions marking the step that failed.
6. **Alert the people who will act,** with a link to the failing run. Alerts
   nobody reads are noise.
7. **Run it once now** and confirm it passes, and that it fails when it
   should.

## With Postman

- `postman monitor create` schedules a collection. Pass `--timezone`
  explicitly; without it the schedule follows the machine running the CLI. It
  runs once immediately unless `--no-run-now`. `postman monitor create
  --help` has schedules, regions and notification options.
- `postman monitor run <id>` gives a verdict now, such as after a deploy.
  `postman monitor update` changes the schedule, runner or environment in
  place and keeps the history, but can't change the collection. `pause` and
  `resume` stop and start it.
- `postman runner regions` lists hosted locations. For a private network,
  `postman runner start` runs a self-hosted runner with the id and key it was
  created with. Pass the key from a secret store, never from a committed file.
  Confirm a recent ping in `postman runner list` before you assign runs.
- A monitor can run over every row of a dataset view, so each run checks every
  tenant or SKU, not one fixed case. See **postman:drive-tests-from-datasets**.
- Monitors live in a workspace. **postman:set-up-postman-in-a-repo** binds
  one, or pass `-w`.

## Verification

Report the monitor's id, schedule with time zone, locations, assertions and
alert recipients, and the result of its first run. A created monitor doesn't
show the API passed. Its run does.
