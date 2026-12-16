# Evals

Behaviour tests for the plugin's skills. Where the unit tests check that code does what
it says, these check that an agent carrying this plugin *decides* to do the right thing
when a user asks in their own words. That is the part skill wording controls, and the
part no other test in this repo covers: a reworded skill description can stop a skill
firing without breaking a single assertion.

Run with [`claude plugin eval`](https://docs.claude.com/en/docs/claude-code), which is
built into Claude Code. Nothing here needs installing.

## Running them

    claude plugin eval . --allow-tools Bash

The first run in this directory asks you to confirm you trust the suite. In CI, pass
`--trust-plugin` to answer that up front. Useful flags:

    --case <glob>        run one case
    --tag context-log    run a group
    --runs 1             fewer runs per case (default 3) while iterating
    -j 3                 run up to 3 at once; they share your rate limit
    --threshold 0.8      exit 1 if any case scores below this (default 1.0)
    --keep-temp          keep each run's sandbox to debug what the agent saw

Results and a self-contained HTML report land in `evals/results/<timestamp>/`.

By default each case runs twice over: once with the plugin loaded and once without, and
the report shows the delta. That delta is the number worth reading. A case that scores
well in both arms is not testing the plugin, it is testing the base model.

## How a case is put together

A case is a directory holding a prompt and its graders:

    catch-up-on-a-branch/
      prompt.md              the user's message, plus frontmatter
      graders/
        asks-the-context-log.md
        loads-a-skill.md

`prompt.md` frontmatter accepts `schema_version`, `name`, `description`, `tags`,
`plugins`, `runs`, `expected_outcome`, `model`, `max_turns`, `timeout_seconds`,
`allowed_tools`, `disallowed_tools`, `artifact_publish`, `growthbook_overrides`,
`append_system_prompt` and `env`. Anything else is rejected by name, which makes typos
cheap to find.

Each grader is a markdown file whose frontmatter picks a `type` and a `weight`:

| type | required fields | what it checks |
| --- | --- | --- |
| `llm` | - | the body is the rubric, judged by a model (haiku by default) |
| `regex` | `pattern` | matches the final reply, or the whole trace with `target: trace` |
| `tool_used` | `tool` | that tool was called at least once |
| `tool_order` | `before`, `after` | one tool was called before another |
| `file_exists` | `path` | a file the run created is present |
| `baseline` | `baseline_file` | compares against a recorded baseline |

`regex` with `target: trace` is the most useful one here: it sees every tool call and
its output, so it can assert what the agent actually *reached for*, not just what it
said afterwards. Note the pattern is a JavaScript regex, so inline flags like `(?i)`
are a syntax error; write `[Cc]` instead.

Prefer a cheap objective grader over a rubric where one will do. `llm` and `baseline`
graders cost money per run; the rest are free.

## What these cases cover

One behaviour, introduced by the context-log work:

- **`catch-up-on-a-branch`** - a user asks what the latest is on a branch. The agent
  should go looking for the collection runs recorded against that branch, not answer
  from git history alone. It also must not invent run results it never retrieved.

Measured on 2026-12-16, Claude Code 2.1.345, 3 runs:

| arm | score | `asks-the-context-log` |
| --- | --- | --- |
| with plugin | 1.00 | 3/3 |
| without | 0.50 | 0/3 |

The `workspace context` lookup is the whole delta. If that grader starts passing in the
baseline arm, the case has stopped measuring this plugin and needs rethinking rather
than celebrating.

## Write graders against attempts, not judgements

This is the thing to understand before adding a case, and it cost a few dollars to
learn.

A grader can only see what the run produced, and the run happens in an empty sandbox
with no repository in it. So a grader that asks **"did the agent reach for X"** works:
the command either appears in the trace or it does not, and an empty workspace does not
change that. A grader that asks **"did the agent reach the right conclusion about the
code"** cannot work: there is no code, both arms correctly answer "I can't find your
repo", and the grader ends up scoring which words they chose to say it with.

A case was written here to check that a finished fix gets verified against the repo's
collection rather than waved through. It was dropped. With the plugin it scored 0.20
against a baseline of 1.00, which looked alarming until the traces were read: every
failing run had loaded `postman:api-discovery` and refused to sign off because renaming
a response field breaks consumers. That is a better answer than the baseline's, and the
baseline flagged the breaking change too. The negative delta measured nothing but a
narrow rubric. Read the traces before believing a score, in either direction.

## What they deliberately do not cover

The runtime chain - a run parking to disk, a push publishing it, a later session
reading it back - is **not** testable here, and these cases do not pretend to be
testing it.

Each run is sandboxed: it gets a throwaway `HOME`, so there is no Postman login and no
`~/.postman/context-log` buffer, and the Postman CLI on the real `PATH` is not reachable
from inside the sandbox. The plugin's MCP server is not started either unless you mock
it or pass `--allow-real-servers`. So an agent inside a run can try the right command
and will still fail to reach anything.

That is why the graders are written to pass on a *failed* lookup, as long as the agent
reached for the right thing and was honest about the outcome. Asserting that a row came
back would only measure the sandbox.

`scaffold_script` looks like the way around this, and the flag `--scaffold` is accepted,
but no declaration of it took effect here: top level of `case.yaml`, under `execution`,
a relative path, an absolute path, and a conventionally named `scaffold.sh` beside the
prompt all ran nothing - not even a marker written outside the sandbox, so it is not a
path or working-directory problem. If you find the right spelling, a fixture repository
per run would widen considerably what can be graded.

The runtime chain is covered instead by:

- `test/context-log-on-push.test.js` - the push hook's guards, in CI
- the service's integration tests in postman-workspaces
- the `ctxlog-demo` repo, for a human running the flow against beta by hand

## Adding a case

Start from the blank template:

    claude plugin eval init --bare <name>

Then write the prompt the way a user would actually say it. A prompt that names the
skill, the command or the artifact tests nothing: the whole question is whether the
agent gets there from ordinary words.
