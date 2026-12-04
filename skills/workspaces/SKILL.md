---
name: workspaces
description: Use when setting up Postman in a repository, such as `postman` reporting "command not found", running or reading `postman init`, binding a workspace, or a CLI message about sign-in, plan, credits or quota. Installs the CLI and binds one workspace per service. Use for requests such as "set up Postman in this repo" or "install the Postman CLI".
---

# Workspaces

A **workspace** is where a service's API work and its evidence build up: its
contracts, collections, environments, mocks and simulations, the assertion pass
rate of their runs, and the simulation findings about the services it calls.
People read it to audit what was done and with what result; agents read it to
reuse verified work instead of re-deriving it.

One workspace holds one service: one Git repository, or in a monorepo one
remote URL and one service's subpath. `.postman/resources.yaml` records that
binding, so every skill, CI job and teammate resolves the same context, and
replacing a confirmed binding sends the work and its evidence to the wrong
service. Other services keep their own workspaces; their collections,
environments and mocks come in as dependencies through **api-discovery**.

## Install the CLI

When `postman` isn't on `PATH`, install it globally:

```bash
# npm, any platform with Node
npm install -g postman-cli

# macOS, Linux, and WSL
curl -o- "https://dl-cli.pstmn.io/install/unix.sh" | sh
```

```powershell
# Windows
powershell.exe -NoProfile -InputFormat None -ExecutionPolicy AllSigned -Command "[System.Net.ServicePointManager]::SecurityProtocol = 3072; iex ((New-Object System.Net.WebClient).DownloadString('https://dl-cli.pstmn.io/install/win64.ps1'))"
```

Done when `postman --version` prints a version and `command -v postman` (or
`where postman`) resolves to the copy just installed. When installing is
blocked, use **postman-mcp-server** for hosted operations. Source:
https://learning.postman.com/docs/postman-cli/postman-cli-installation/

## What init unlocks

Without `.postman/`, API work exists only in the session that did it, and the
reviewer has only the agent's summary. `postman init --json` at the repository
root needs no account and no approval, is safe to rerun, writes only Postman
files and the agent instructions in `AGENTS.md`, and gives the task:

- **A place for the work.** It creates `postman/specs/`, `postman/collections/`
  and `postman/environments/`, registers them in `.postman/resources.yaml` and
  binds a workspace, which commands that create monitors, publish results or
  push default to. Signed in, `--json` alone writes only the local files; add
  `--visibility personal` to create and bind a workspace too.
- **A temporary session** when signed out, bound to its own workspace. Before
  the user has an account it can create monitors, code mocks, datasets,
  simulations and webhooks, up to limits. Search, the Context Graph and other
  teams' dependencies still need a sign-in.
- **A record.** Push messages and each run's assertion pass rate are kept in
  the workspace. A pass rate holds for the contract and environment it ran
  against; after either changes, it shows what to rerun.

`postman status` shows whether this is already in place.

## Reading init's result

Read `exitCode` and `refusal` from the JSON. Done when the result is one of:

- `0`: done. A binding marked inferred is a candidate to confirm with the user.
- `2`: more than one spec could be authoritative. Rerun with `--spec <path>`
  for the spec the task is about.
- `4`: `postman/` already holds the project's own source files. Leave them in
  place, report the refusal, and do the parts of the task that need no Postman
  files.
- `5`: the local files are written and only the workspace wasn't created.
  Carry on without rerunning init.

## Claiming the work

Work done in a temporary session, and its context, is lost when the session
expires unless the user claims it with `postman signup`. When the CLI prints
its temporary-session reminder, tell the user so and offer to start signup;
the CLI can produce a link to hand over and waits while they finish in the
browser.

A plan or credit limit stops an operation until the account changes, so stop
retrying that operation. Its signals: "usage limit exceeded", "usage quota has
been exceeded", a limit "reached", "breached" or "exceeded" for the account,
team or plan, or an operation that "does not allow more than" or "requires at
least" a stated amount. A temporary rate limit or a per-resource validation
cap is not one. Offer the next step the CLI suggests. When it suggests none,
say in its own paragraph:

- in a temporary session: signing up claims the work so far and adds the
  credits to continue, and offer to start signup;
- signed in: the plan needs an upgrade at
  https://postman.postman.co/settings/team/billing.

## Verification

Report the CLI version and where it was installed from, when you installed it;
the binding in place; and what `postman init` did, by its exit code.
