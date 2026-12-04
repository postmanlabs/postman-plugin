# Investigation

Read-only. It produces a cited answer, not a code change.

1. **Pick the source by the question:** who owns or calls an API, and what a
   change touches → **api-discovery**; how an endpoint behaves → run its saved
   requests against the named target (**api-testing**); what the contract
   promises → the spec or collection. Done when each part of the question has a
   source.
2. **Gather.** Done when every claim has its citation: a file path, a resource
   ID, a Context Graph ask ID or a run's output.
3. **Confirm the consequential leads** against a definition, source code or
   telemetry, since the Context Graph covers only what is connected and
   ingested. Done when each lead that changes the answer is confirmed or
   labeled unconfirmed.
4. **Switch playbooks** when the answer turns into a change: the playbook for
   that change starts from what you found. Done when the answer needs no
   change, or the new playbook's first step is checked off.

**Report:** the answer with a citation per claim, the sources searched, and the
gaps a miss in them leaves.
