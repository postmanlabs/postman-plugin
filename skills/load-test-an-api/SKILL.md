---
name: load-test-an-api
description: Use when measuring how an API behaves under concurrent load (capacity, latency percentiles, error rates, spikes) or setting performance thresholds, or when converting a JMeter, Gatling or ReadyAPI/SoapUI load test to Postman. Picks the load profile from the failure you want to find, keeps the load generator from becoming the bottleneck, and gives each virtual user its own data so the run measures capacity, not collisions. Use for requests such as "load test this API", "can this handle 500 rps" or "import my JMeter plan".
---

# Load and performance testing

A load test answers one question, for the workload, data and network path it
actually used. Decide the question first.

1. **Pick the failure to look for.** Sustained concurrency, degradation as
   load grows, a sudden spike, or holding at peak. Each needs a different
   profile.
2. **Make the workload realistic.** Use the real mix of requests, auth and
   payloads. A test that hits one cheap endpoint measures that endpoint.
3. **Agree the target and limits before sending load:** environment, peak
   users, duration, and what writes will do. Never load a shared or production
   service without that agreement. Start with a small run to catch wiring
   errors.
4. **Set thresholds from the objective,** such as p95 under 500 ms and errors
   under 1%. Latency alone looks good when requests fail fast.
5. **Separate the target from the generator.** When the machine sending load
   runs out of CPU or network, the numbers describe it, not the API.
6. **Give each virtual user its own data** when users would collide, such as
   the same account or cart. Otherwise the run measures 409s, not capacity.

## With Postman

- `postman performance run <collection>` adds virtual users and a profile
  (`fixed`, `ramp-up`, `spike`, `peak`) to an existing collection, with
  thresholds like `--pass-if "less_than(p95, 500)"`. The runner is `local`,
  `postman-cloud`, or `postman-cloud-static-ip` for targets with an IP
  allowlist. Read `postman performance run --help` for syntax. Thresholds are
  judged after the run, so a failing one doesn't stop traffic early.
- With a workspace dataset view and `--dataset-distribution fixed`, each
  virtual user gets its own row for the whole run. See
  **postman:drive-tests-from-datasets**.
- `postman performance list` and `postman performance get <run-id>` read past
  runs to compare against.

## Importing other tools' tests

- **JMeter `.jmx`:** follow [references/jmeter-import/README.md](references/jmeter-import/README.md).
- **ReadyAPI or SoapUI project `.xml`:** follow [references/readyapi-import/README.md](references/readyapi-import/README.md).
  `postman collection import` converts it, and Groovy scripts come out
  marked for manual translation.
- **Gatling simulation:** follow [references/gatling-import/README.md](references/gatling-import/README.md).
  There is no importer. You build the collection from the source.

Each import writes a report of what mapped exactly, what was approximated and
what has no equivalent. Report those gaps; don't fake them.

## Verification

Report the workload, profile, runner, achieved request rate, latency
percentiles, error rate and the threshold verdict. Say whether the generator
or the data limited the result, and what the numbers don't cover.
