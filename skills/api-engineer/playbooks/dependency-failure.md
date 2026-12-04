# Dependency failure

Answer "what happens to this request, and the data it writes, when that service
fails" by running the failure, not by reading the code.

1. **State the outcome to test:** what should happen to which request or
   record when which service fails in which way. Done when the expected outcome
   and the observation that tells right from wrong are written down: the
   response, the stored state, a side effect such as stock reserved and never
   released.
2. **Read the caller.** Done when each failure point on the path is listed
   (before a write, after a write that may have completed, during
   compensation) with the client's timeout, retries and idempotency key.
3. **Bring up the simulation** (**api-simulation**), reusing one under
   `postman/simulations/` that covers these services. The code under test runs
   for real and is never a member. Done when the run logs `listening` and a
   baseline request passes with the members' requests in the log.
4. **Inject each failure** from step 2, one at a time, then combined where the
   question depends on their interaction. Done when each failure has the
   caller's response and the resulting state recorded.
5. **Record what you established** in the simulation's `<name>.context.yaml`.
   Done when every claim the runs settled or contradicted has its status,
   verification and source updated.
6. **Hand off a wrong outcome** to the [endpoint-bug](endpoint-bug.md)
   playbook, starting at its step 4 with the failing injection as the red
   repro. Done when every outcome matched step 1, or each one that didn't is
   a red repro in that playbook.

**Report:** a table of failure, caller outcome and resulting state, labeled
"against the simulation", where each stand-in came from, and what still needs
the real service.
