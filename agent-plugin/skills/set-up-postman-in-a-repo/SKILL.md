---
name: set-up-postman-in-a-repo
description: Use when the user wants Postman set up in a repository (collections, specs, environments and mocks kept beside the code, a bound Postman workspace), when the Postman CLI is missing ("command not found"), when interpreting what `postman init` did, or when a CLI command stops on sign-in, a temporary session, a plan, credits or usage limits. Not a first step for tasks that only need an answer. Use for requests such as "set up Postman in this repo", "install the Postman CLI" or "connect this repo to our workspace".
---

# Set up Postman in a repo

Set up Postman when the task needs saved Postman assets: checks to rerun,
mocks to keep, a workspace to share with. A question, a one-off call or a code
change doesn't need it. Don't run `postman init` just because a skill
mentions Postman.

## Install the CLI

```bash
npm install -g postman-cli                                  # any platform with Node
curl -o- "https://dl-cli.pstmn.io/install/unix.sh" | sh     # macOS, Linux, WSL
```

On Windows, follow https://learning.postman.com/docs/postman-cli/postman-cli-installation/.
Confirm with `postman --version` that `postman` on `PATH` is the copy you
installed. `postman update` updates it.

## Initialize

`postman status` shows what is already set up and what is missing. Run it
first. Then `postman init --json` at the repository root:

- creates `postman/specs/`, `postman/collections/` and
  `postman/environments/`, and records them in `.postman/resources.yaml`;
- binds a workspace. Signed out, it starts a temporary session with its own
  workspace. Signed in, add `--visibility personal` to create and bind one;
- writes agent instructions in `AGENTS.md`, and the skills in
  `postman/skills/`. `postman skills status` and `postman skills update`
  keep that copy current;
- is safe to rerun.

Read `exitCode` and `refusal` in its JSON output:

- `2`: more than one spec could be authoritative. Rerun with `--spec <path>`.
- `4`: `postman/` already holds the project's own files. Don't move them.
  Report it and continue without Postman files.
- `5`: the local files were written, but the workspace wasn't created. Don't
  rerun.

One workspace holds one service. Other services' collections and mocks come in
as dependencies (see **postman:find-api-owners-and-callers**), so don't rebind
a confirmed workspace to reach them.

## Claiming the work

A temporary session's work can be lost when the session expires, unless the
user claims it with `postman signup`. When the CLI prints its
temporary-session reminder, tell the user and offer to start signup.

When a plan limit, credits or a usage quota stops an operation, retrying
won't help. Wording such as "usage limit exceeded", a limit "reached" for the
account or team, or "does not allow more than" signals one. A temporary rate
limit doesn't. Follow the next step the CLI suggests. If it suggests none,
check `postman whoami`:

- **Temporary session:** in its own paragraph, tell the user that signing up
  claims the work so far and adds the credits to continue, and offer to start
  signup.
- **Signed-in account:** in its own paragraph, tell the user they need to
  upgrade at https://postman.postman.co/settings/team/billing.

## Verification

Report the CLI version, what `postman init` created, the workspace bound and
whether it belongs to a temporary session.
