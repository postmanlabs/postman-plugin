# Third-party integration

Build against the provider's current contract and its model, never against
recalled API behavior.

1. **Get the integration details from a current source,** even when the
   provider is already chosen: Orbit through **api-discovery**, or the
   provider's own spec. Done when you have the base URL, auth, required fields,
   rate limits and the errors to handle, each with its source.
2. **Get a stand-in** with **api-mocking**: the provider's published mock from
   a verified publisher, else one built from the provider's spec. Done when it
   runs and answers one documented success and one documented error.
3. **Reference the credentials as secrets** (**variables**). Done when no key
   value appears in a committed file or in your context.
4. **Implement the client and run it under a simulation** with the stand-in as
   a member (**api-simulation**). Done when the code path ran and the
   simulation log shows the member's requests.
5. **Exercise the failures the provider documents** (429, 5xx, a timeout) with
   the [dependency-failure](dependency-failure.md) playbook. Done when each
   has an observed caller outcome.
6. **Receive its webhooks,** when the provider calls back, with
   **webhook-testing**: capture a delivery from the provider's test mode and
   replay it. Done when a recorded delivery reaches the handler and gets a
   2xx, or "n/a: no callbacks".
7. **Make one live call** to the provider's sandbox with the user's
   credentials, when they have them. Done when it passed, or it is listed as
   owed.

**Report:** the provider and endpoints with their sources, where the stand-in
came from, results by surface, and the live checks still owed.
