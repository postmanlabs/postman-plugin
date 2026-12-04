# Trigger evals

Query sets that check whether a user message loads the right Postman skill.
There is one file per skill, `<skill>.json`, named for the skill set after the
merge (ai-readiness in api-documentation, api-simulation in api-mocking,
cli-install in workspaces).

```json
{"skill": "api-mocking", "queries": [{"query": "...", "expect": "api-mocking"}]}
```

Each file holds 16 queries. Eight expect the file's own skill. The other eight
are near misses: they share keywords with that skill, but `expect` names a
different skill, or `none` when no Postman skill should load (a unit test of
an internal function, a UI-only change, a non-HTTP task). A query that shows up
in more than one file has the same `expect` in each.

Scoring: a query is a hit when the first `postman:<name>` Skill call in the
session equals `expect`. For `none`, it is a hit when no `postman:` skill
loads.

Run the sets with `node scripts/eval-triggers.js`, which sends each query to
Sonnet.
