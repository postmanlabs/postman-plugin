---
name: triage-a-failing-api
description: Use when a deployed API is failing, erroring or slow (alerts firing, users reporting errors, a monitor failing, latency spiking), including when the cause may be a service it depends on. Narrows the failure by scope, timing and layer from real requests, monitor history and traffic before changing code, and turns the cause into a check that catches it next time. Use for requests such as "the orders API is returning 500s", "checkout got slow after the deploy" or "why is this monitor failing".
---

# Triage a failing or slow API

Mitigate first if users are hurting, then find the cause. Every step below
narrows the search, so don't skip to a fix.

1. **Reproduce it with a real request** against the affected environment.
   Record the status, body, latency and any request id. See
   **postman:call-and-debug-apis**.
2. **Scope it.** Is it every endpoint or one, every caller or some, every
   region or one, every input or some? A failure in only some inputs points at
   data. A failure in one region points at infrastructure.
3. **Time it.** When did it start, and what changed then: a deploy, a config
   or flag change, a dependency's incident, a traffic spike, a certificate
   expiring?
4. **Find the layer.** Compare the API's own latency and errors with those of
   the services it calls. Follow the request id through logs and traces. A
   timeout in your API is often a slow dependency.
5. **Confirm the cause,** by reproducing the failure on purpose or reverting
   the change and watching it stop.
6. **Fix, verify with the original request, and keep a check** that would
   have caught it.

## With Postman

- **Monitor history.** For an existing monitor, `postman monitor jobs list
  <monitor-id>`, `postman monitor jobs get <job-id>` and
  `postman monitor runs get <run-id>` separate a failed region, a connection
  error and a failed assertion. `postman monitor metrics <monitor-id>` shows
  which request got slow and when.
- **A dependency's failure.** **postman:run-against-mocks** reproduces a
  timeout, `429` or `5xx` from a service your API calls, without breaking the
  real one, and shows what your API did with it.
- **Who is affected.** **postman:find-api-owners-and-callers** finds the
  services that call the failing endpoint.
- **A regression check.** Save the reproducing request with assertions. See
  **postman:verify-an-api-change** and **postman:set-up-api-checks-and-alerts**.

## Verification

Report the symptom, scope and start time, the cause with the evidence that
confirms it, the fix, and the request that now passes. Keep confirmed findings
apart from suspicions.
