---
name: performance-testing
description: Use when load-testing or benchmarking an API with concurrent virtual users and latency or error thresholds, or importing a JMeter `.jmx`, ReadyAPI or Gatling project into a collection and `postman performance run`. Separates the target's limits from the load generator's. Use for requests such as "load test this API" or "import my JMeter plan".
---

# Performance Testing

A collection supplies realistic request sequences; `postman performance run`
adds concurrency and a load profile. This makes performance claims repeatable,
but only for the workload, data, and network path actually exercised.
Collections run directly: converting with `postman-to-k6` is not required.

1. Choose the failure mode before the profile: `fixed` tests sustained
   concurrency, `ramp-up` explores degradation as load grows, `spike` tests
   sudden surges, and `peak` tests staying near maximum load. Reuse the
   collection's auth and assertions, and check that its operations and data
   represent the workload rather than repeating one unusually cheap request.
   Done when the profile is named with the failure mode it probes.
2. Establish the target, VU count, duration, and effects of write requests
   before sending load. Existing user authorization for that scope is enough;
   resolve missing limits before stressing a shared or production service.
   Thresholds are evaluated after the run, so a failing gate will not stop
   traffic early. A small initial run can expose wiring failures before a
   larger authorized test. Done when the target, VU count, duration and write
   effects are agreed.
3. Choose the runner by reachability and capacity. `local` uses this machine
   or CI runner; its CPU or network can become the bottleneck. `postman-cloud`
   moves generation to Postman's infrastructure, while
   `postman-cloud-static-ip` supports targets with IP allowlists. Verify
   reachability before interpreting connection failures as service capacity.
   `postman-cloud` runs use the session and workspace that init provides.
   Done when one request from the chosen runner reaches the target.
4. Set thresholds that represent the user's objective, such as
   `--pass-if "less_than(p95, 500)"`. Supported metrics include `avg`, `p90`,
   `p95`, `p99`, `error_rate`, and `rps`; latency alone can look good when
   requests fail quickly. Use `postman performance run -h` for current syntax,
   units, and runner-specific options. Done when each objective has a
   `--pass-if`.
5. Give each VU its own data where concurrent writes would collide. When
   the API ties a session, account or cart to one caller, two VUs on the
   same row get 409s or overwrite each other, and the run then measures
   data collisions, not capacity. `--dataset-distribution fixed` with
   `--dataset-id`/`--dataset-view-id` gives each VU its own row of a dataset
   view, such as its own load-test account, for the whole run; a view such as
   `SELECT * FROM accounts WHERE status = 'active'` drops disabled accounts.
   Rows beyond the VU count go unused; the default `round-robin` cycles every
   row. `--data-file` draws rows at random per iteration, so VUs share rows:
   fine for read-only requests. The dataset flags take only a workspace
   dataset with uploaded sources (**datasets**' "Where it lives"): a local
   `.dataset.yaml` fails "Not authorized to access this dataset or view.", and
   a source added without `--upload` fails "This view uses a source that is
   not synced to Postman cloud."
   Setup/teardown collections on hosted runners execute once
   around the test, not once per iteration.
   `--use-mock` can baseline collection and script overhead; its numbers are
   the mock's, not the backend's. Done when no two VUs write with the same row,
   or the requests only read.

## Importing from JMeter, ReadyAPI or Gatling

Import the source into a collection, then treat it as the collection above.
Every import reports what mapped exactly, what was approximated and what has
no equivalent, such as think time, open-model injection and non-HTTP samplers,
rather than faking it. [reference/perf-run.md](references/perf-run.md) is what
the imported run can express; read it with the source's files:

| Source | Start here | Then, as the README directs |
| --- | --- | --- |
| JMeter `.jmx` | [jmeter-import/README.md](references/jmeter-import/README.md) | [mapping-table](references/jmeter-import/mapping-table.md), [script-translation](references/jmeter-import/script-translation.md), [import-report](references/jmeter-import/import-report.md) |
| ReadyAPI / SoapUI `.xml` | [readyapi-import/README.md](references/readyapi-import/README.md) | [mapping-table](references/readyapi-import/mapping-table.md), [script-translation](references/readyapi-import/script-translation.md), [loadtest-to-perf](references/readyapi-import/loadtest-to-perf.md), [import-report](references/readyapi-import/import-report.md) |
| Gatling `Simulation` (Java, Kotlin, Scala, JS, TS) | [gatling-import/README.md](references/gatling-import/README.md) | [mapping](references/gatling-import/mapping.md), [injection](references/gatling-import/injection.md), [feeders](references/gatling-import/feeders.md), [unsupported](references/gatling-import/unsupported.md) |

ReadyAPI converts in the CLI (`postman collection import --type readyapi`) and
writes a v3 collection; each Groovy script comes out as a
`[MANUAL TRANSLATION REQUIRED]` placeholder to translate to `pm.*`. JMeter and
Gatling are converted by reading the source and write a v2.1 collection, which
`postman collection migrate` turns into v3 before a workspace push. Done when
the import report lists every source element as mapped, approximated or
unsupported.

## Verification

Report the workload, runner, achieved traffic, latency and error metrics,
and threshold verdict. Identify generator limits or target errors that prevent
attributing the result to API capacity. See **api-testing** for functional
assertions and **ci-integration** when the measured threshold becomes a gate.
