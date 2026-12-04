# Workflow evals

Three tasks per `api-engineer` playbook, in the shape of Anthropic's skill evals: a `query`, the
`files` the scratch repo should hold, and the `expected_behavior` a grader checks the transcript
against. They are graded by hand, not in CI: run each `query` with
`claude -p --model sonnet --plugin-dir <checkout>` in a repo set up as `files` describes, then mark
each expected behavior as met or not, with the transcript line that shows it.

A playbook change that fails an expected behavior it used to meet is a regression.
