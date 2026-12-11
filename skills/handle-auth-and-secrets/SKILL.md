---
name: handle-auth-and-secrets
description: Use when an API call needs credentials (API keys, bearer tokens, OAuth 2.0 flows, refresh tokens, basic auth, AWS signatures, client certificates), when auth fails, or when deciding where a key, token or password should live. Keeps secret values out of source, logs, committed files and the agent's context while the code and requests still resolve them. Use for requests such as "where should I put this API key", "set up OAuth for this API" or "my token keeps expiring".
---

# Handle auth, tokens and secrets

Two jobs that are easy to mix up: getting the auth scheme right, and keeping
the secret value safe. Do both.

## Get the scheme right

1. **Read the provider's auth docs** for this exact API and version: header
   name and prefix, scopes, token lifetime and refresh flow. Many APIs offer
   several schemes. Pick the one meant for server-to-server, user-delegated or
   browser use, whichever this code is.
2. **Handle expiry in code.** Refresh before expiry or on the first `401`,
   once, then fail. Never loop on refresh.
3. **Ask for the least access.** Request only the scopes the task needs, and
   use a separate key per environment.

## Keep the value safe

1. **Never put a secret in source, a committed file, a log line or a command
   argument.** Shell history and CI logs keep arguments.
2. **Code reads secrets from its environment or a secret manager.** Commit a
   template, such as `.env.example`, with names and no values.
3. **Don't read secret values into your own context.** Have the user type them
   into a masked prompt or a secret store, then refer to them by name.
4. **Redact in output.** When showing a request, mask `Authorization`,
   cookies and keys.

## With Postman

- **Request auth.** `postman request` has `--auth-<type>-<param>` helpers for
  bearer, basic, API key, AWS and more, and saved requests inherit auth from
  their collection or folder, so it is defined once.
- **Variables and scopes.** Target-specific values, such as `base_url`, go in
  an environment, and API defaults go in collection variables. When a value
  surprises you, check precedence: script values beat iteration data, then
  environment, collection and global.
- **The shared vault.** `postman secret create <KEY>` prompts for the value,
  masked, and stores it in the team's vault. An environment variable then
  points at the vault with `postman environment var set <name> --secret-id
  <id> --vault-id <id>`, so the committed file carries ids, not the value.
  In an environment file, only `secret: true` marks a variable secret.
  `type: secret` alone leaves the value readable. Vault commands need a
  signed-in CLI.
- **Files.** Environment and globals file shapes are in
  [reference/environment-files.md](reference/environment-files.md) and
  [reference/globals-files.md](reference/globals-files.md). Auth on a
  collection, folder or request is in **postman:verify-an-api-change**'s collection file reference.
- **CI.** Read the token from the CI secret store into a variable. Interactive
  sign-ins such as `postman mcp login` don't work there.

## Verification

Send one authenticated request and check its response against the contract,
with credentials kept out of the output. A masked value on screen doesn't
prove the committed file is clean: check the diff for literal secrets. Report
where each credential lives and how the code resolves it.
