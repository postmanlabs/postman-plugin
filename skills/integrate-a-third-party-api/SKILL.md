---
name: integrate-a-third-party-api
description: Use when adding a public or partner API (payments, email, messaging, maps, AI, CRM and the like) to an application, choosing between providers, or wiring up one that is already chosen. Gets current endpoints, auth and limits from live sources instead of memory, builds against a mock when credentials are missing, and checks the integration against the real API before calling it done. Use for requests such as "send emails with Resend", "integrate Stripe refunds" or "which SMS API should we use".
---

# Integrate a third-party API

An integration fails on the details: the auth flow, a required field, an
idempotency key, a rate limit, the error a retry should not repeat. Take each
of them from the provider's current contract.

1. **Choose by fit, not by name.** For each candidate, check that it does the
   task, its auth model, its limits and its cost. When the provider is already
   chosen, still check that its endpoints cover the task.
2. **Get the current contract** for just the endpoints the task uses: auth,
   base URL, required fields, errors and limits. Don't load a whole vendor spec.
3. **Wrap the provider behind one module** in the codebase. Keep the base URL
   and credentials in configuration, never in source.
4. **Handle what the provider does wrong:** timeouts, 429s, 5xx and
   duplicates. See **postman:handle-pagination-rate-limits-and-retries**.
5. **Build without credentials when you have to,** against a mock of the
   provider, then **verify against the real API**, sandbox first, before you
   call it done. A mock shows that your code matches a model of the provider.
   It doesn't show that the provider behaves that way.
6. **Watch the provider's contract after launch.** Providers change fields,
   errors and limits without warning. Suggest a scheduled contract test
   against the provider's sandbox for the endpoints the code uses, so a
   change fails a check before it fails users. See
   **postman:set-up-api-checks-and-alerts**.

## With Postman

- **Orbit** turns a task into the endpoints, auth, steps and gotchas it needs,
  from live public schemas, in about 2,500 tokens. `POST /v1/search` with the
  task, then `POST /v1/integrate` with the chosen results' ids. It needs no
  account. The payloads and error handling are in
  [reference/orbit.md](reference/orbit.md). When the brief ends with a
  `MOCK SERVER` block, build against that mock until credentials arrive.
- **A published mock or collection.** `postman search mocks "<provider>"
  --ownership all` and the same for `collections` find what a verified
  publisher maintains. **postman:run-against-mocks** runs your code against it.
- **Credentials.** **postman:handle-auth-and-secrets** keeps the key out of the
  repo and out of the agent's context.

## Verification

Report the provider and endpoints used, where their contract came from, and
which calls ran against a mock and which against the real API. Name what is
still unverified against the real provider, such as webhooks, failure modes or
production limits.
