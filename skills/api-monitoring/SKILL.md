---
name: api-monitoring
description: Use when setting up recurring checks of a live API, running or diagnosing a Postman Monitor, changing its schedule, or reaching private APIs through a self-hosted runner. Reuses collection assertions and traces a failure to its run. Use for requests such as "check this API every minute".
---

# API Monitoring

A monitor turns a saved collection into recurring evidence about a live API.
It can catch behavior that changes after deployment or between developer
sessions, but only if its assertions, environment, and execution location
exercise the guarantees users depend on. Its run history stays in the
workspace, so whoever reviews a deploy or answers an alert reads what passed
and when, not a summary of it. A temporary session from `postman init` can
create and run monitors before the user has an account.

1. Reuse the collection's meaningful assertions before scheduling it. A
   request returning 200 is a weak health signal if the response can violate
   the contract. Check auth, target environment, and write side effects; use
   **api-testing** to establish what the collection actually verifies. Done
   when each guarantee the monitor should watch has an assertion.
2. Choose cadence, timezone, execution location, and alert recipients from
   the operational need. `postman monitor create -c <collection-id>` uses
   the linked workspace unless one is supplied. Inspect command-specific
   `-h` and available service options for supported schedules and limits.
   Creation starts an immediate run by default; `--no-run-now` avoids that
   when only scheduling was requested. Pass `--timezone` with the zone the
   user means (for example `America/New_York`); without it the schedule uses
   the zone of the machine running the CLI. Leave the month field as `*`; to
   limit a schedule to certain months, write them as three-letter names such
   as `jan`, not numbers. Done when cadence, timezone and recipients are
   chosen from what the user needs.
3. Choose a Postman region for a reachable public API. Use a self-hosted
   runner when the target is reachable only inside the user's network;
   running one adds infrastructure to maintain. `postman runner regions`
   provides valid hosted locations and `runner list --json` the full IDs of
   registered private runners. `monitor create/update --runner` accepts either;
   multiple locations help distinguish API failures from regional reachability.
   Done when one run from each location reaches the target.
4. Update a monitor in place to keep its run history.
   `monitor update` cannot change the collection, and cannot pause or resume
   the monitor: use `monitor pause`/`monitor resume` for that. `update -e`
   swaps the environment and `--clear-environment` removes it. A different
   collection requires a replacement, so plan the handoff before deleting the
   old monitor and its continuity. Permanent deletion needs explicit intent.
   Done when the monitor shows the change and keeps its history.
5. Use `postman monitor run <id>` for an immediate verdict, such as after a
   deploy. `--async` returns a job handle when the caller need not wait.
   The CLI timeout caps waiting, not execution: after a timeout, read the job
   with `monitor jobs get <job-id>`; its state is the verdict. Done when the
   job has a terminal state.
6. Answer each failure question at its level. `monitor jobs list
   <monitor-id>` finds jobs, `monitor jobs get <job-id>` shows terminal state
   and regional outcomes, and `monitor runs get <run-id>` shows assertions
   within an attempt. A failing region, a connection error, and a failed
   assertion imply different fixes. For a trend across runs, such as which
   request got slow, use `monitor metrics <monitor-id>`. In a CI gate, run
   `monitor run` without `-x`, so a failed run fails the build. Done when each
   failure is placed at its level: region, connection or assertion.
7. A failure that traces to a service this API calls can be reproduced and
   kept as a test case; see **api-mocking**'s simulation branch. Done when the
   failure reproduces there, or it doesn't trace to a dependency.

A monitor that sends one fixed request checks one case. Pointed at the
dataset view the collection's tests already run over, each scheduled run
checks every case, such as each active SKU's price, so a regression that hits
only some rows shows up between deploys. Pass `--dataset-id` and
`--dataset-view-id` of a workspace dataset (**datasets**' "Where it lives");
`--iteration-strategy` and `--iteration-count` set how each run uses the rows.
A health check needs no dataset.

For discovery, `monitor list` supports workspace and collection filters; to
page it, pass `--cursor` with the value from the previous page. Its runner filter
is for a self-hosted ID and cannot be combined with other filters; a page-local
name filter does not establish absence across all pages.

For a private runner, use `runner start` with the ID and key from the runner
created in Postman, and verify it is reporting in before assigning runs: a
recent `Last ping` in `runner list` (`lastPingAt` under `--json`; `never`
means it has not connected). Inspect its help for proxy, private CA,
residency, and health-metric options only when the network requires them.
Runner activity is reported by default; `--no-report-events` disables that
reporting when the task requires it. Pass the runner key at runtime, from the
user or a secret store (for example `--key "$RUNNER_KEY"`), and keep it out of
files in the repository. `runner` commands need the account the runner was
created in.

## Verification

Report the actual monitor configuration or terminal job/run outcome, including
where it executed and which checks failed. A created monitor, accepted job,
or a runner reporting in alone does not prove the API passed its health checks.
