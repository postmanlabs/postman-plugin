# New or changed endpoint

The contract changes first, then the code, then checks that hold the two
together.

1. **Find the contract.** Read the spec or collection the bindings name, or
   look under `postman/specs/` and `postman/collections/`. Done when you can
   name the file that owns this endpoint's contract, or the one you created
   for it.
2. **Find the consumers** when the change alters an existing response, field,
   status code or auth rule: **api-discovery**'s Context Graph and search.
   Done when each consumer is listed, or the sources you couldn't reach are
   named. A new endpoint has none: write "n/a: new endpoint".
3. **Write the contract change** with **api-documentation**: inputs, the
   response, and each error a caller handles (the 400, 404, 409), each with a
   saved example. Done when the diff states every behavior the task changes
   and `postman spec lint` or `postman collection lint` passes. Flag any
   choice that makes callers harder to write, with its tradeoff.
4. **Implement.** Done when the build and the existing tests pass.
5. **Save the checks** with **api-testing**: one saved request per changed
   behavior, with `pm.test` assertions taken from the contract. Inputs that
   vary by case come from a dataset (**datasets**). Done when every behavior
   from step 3 has an assertion.
6. **Run them** against the service running locally. When this code calls
   other services, run it under a simulation (**api-simulation**). Done when
   the run exits 0 and you have its assertion counts and surface.
7. **Give callers a stand-in** when a frontend or another team builds against
   this before it ships: a mock from the contract (**api-mocking**). Done when
   the API's collection passes against the mock, or "n/a: no early callers".
8. **Publish** per the router's Autonomy. Done when the contract, requests and
   any mock are committed with the code.

**Report:** the contract diff, the saved requests and the command that reruns
them, results by surface, the consumers affected, and the live checks still
owed.
