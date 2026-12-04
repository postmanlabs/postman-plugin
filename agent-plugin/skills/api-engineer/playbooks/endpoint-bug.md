# Endpoint bug

Every shipped line traces to a repro that went red and then green on the same
surface.

1. **Reproduce it as a saved request** (**api-testing**) against the surface
   where it was reported, or the closest one you can reach. Done when the
   request's assertion fails and shows the bug: the loop is **red**.
2. **Decide what is wrong: the code or the contract.** Read the contract for
   this behavior. When the contract is wrong or says nothing, the fix changes
   the contract, so find the consumers first (**api-discovery**). Done when you
   name the wrong artifact and the evidence for it.
3. **Reproduce through the dependency** when the cause is a response from a
   service this code calls: run the [dependency-failure](dependency-failure.md)
   playbook to step 4 for that failure. Done when the repro goes red under the
   simulation, or "n/a: no dependency involved".
4. **Commit the red request before the fix,** so history shows the failure
   first. Done when a commit holds the failing request and no fix.
5. **Fix the root cause,** the first place the code went wrong. Done when the
   repro is **green** on the surface where it was red and the rest of the
   collection still passes.
6. **Publish** per the router's Autonomy. Done when the request is committed
   in the collection as a regression check.

**Report:** what was broken, the root cause, the fix, the failing-then-passing
run output verbatim, and its surface.
