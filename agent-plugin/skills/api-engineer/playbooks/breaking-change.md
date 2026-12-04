# Breaking-change review

A review produces a verdict per change, each backed by its consumers. Change
code only when asked.

1. **List the changes.** Diff the spec, collection and handlers between the
   base and the change. Done when every changed operation, field, status code,
   auth rule, default and limit is listed.
2. **Classify each one.** Breaking: a removed or renamed field, a new required
   input, a narrowed type or enum, a changed status code or error shape,
   stricter auth, a changed default or page size. Additive: everything a
   current caller can ignore. Done when each change has a class and a reason.
3. **Find the consumers of each breaking change** with **api-discovery**,
   using search and the Context Graph together, since a miss in one source
   doesn't establish absence. Done when each breaking change lists its
   consumers or "none found in <sources>", and any source skipped while signed
   out is named.
4. **Check the consumers you can reach.** Run a consumer's saved collection,
   added as a dependency, against a mock of the changed contract
   (**api-mocking**) or the changed service. Done when each consumer has a
   result or "not run: <reason>".
5. **Recommend** for each breaking change: ship as is, make it additive,
   version it, or deprecate it with a window. Done when each has one.

**Report:** a table of change, class, consumers, evidence with its surface and
recommendation, then the consumers still unverified.
