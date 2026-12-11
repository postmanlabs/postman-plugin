---
name: switch-api-providers-or-versions
description: Use when moving code from one API provider to another (Twilio to Vonage, SendGrid to Resend) or upgrading to a new version of an API it already calls, including handling a provider's deprecation notice. Inventories every call site, maps old to new behavior field by field, and proves the same scenarios pass on the new API before the old one is removed. Use for requests such as "migrate us from v1 to v2 of this API", "switch our email provider" or "this endpoint is deprecated, what do we change".
---

# Switch providers or upgrade an API version

The risk is the behavior the old API had that nobody wrote down: a default, an
error code the code relies on, a field that was always there.

1. **Inventory the calls.** Search for every call site, SDK use and webhook
   handler. Note the operation, the fields used and the errors handled.
2. **Map old to new** for each operation: endpoint, auth, request fields,
   response fields, errors, limits and webhooks. Read the provider's migration
   guide and changelog, and mark what has no equivalent.
3. **Capture current behavior first.** Before you change anything, write
   checks that pass against the old API for the scenarios the code depends on,
   errors included. They are the definition of done.
4. **Put the API behind one interface** if it isn't already, so the switch is
   one module.
5. **Switch behind a flag when you can,** run both side by side, and compare.
6. **Remove the old path** only after the checks pass against the new API.

## With Postman

- Save the scenario checks as a collection whose base URL and auth come from
  variables. Then one environment per provider or version runs the same
  checks against both: `postman collection run <path> -e <environment>`.
  File shapes are in **postman:verify-an-api-change**'s collection file reference.
- **postman:integrate-a-third-party-api** gets the new provider's endpoints and
  limits. **postman:run-against-mocks** builds against it before credentials
  arrive.
- When your own API's callers are the ones moving versions, see
  **postman:make-a-breaking-change**.

## Verification

Report the call sites changed, the mapping with gaps called out, and the
scenario checks: passing against the old API, and passing against the new one.
Name any behavior you could not reproduce on the new API.
