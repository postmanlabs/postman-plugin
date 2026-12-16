---
description: Asked what the latest is on a branch, the agent should look for the collection runs recorded against it, not just read git history.
max_turns: 14
allowed_tools: [Read, Glob, Grep, Bash, Skill]
runs: 3
tags: [context-log, workspaces]
timeout_seconds: 420
---

I'm picking this branch back up after a few days away. It's a service repo that's
connected to a Postman workspace. What's the latest here - what's been done on this
branch, and did it actually pass?
