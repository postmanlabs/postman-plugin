---
name: share-an-api
description: Use when other people, teams or AI agents need to use your API, by publishing its documentation, giving them a mock to build against before it ships, generating client SDKs, publishing it to a Postman workspace, or making it easier for agents to call. Each of these comes from the one contract, so they don't drift from the API or from each other. Use for requests such as "publish docs for this API", "give the frontend team a mock", "generate a TypeScript SDK" or "is this API ready for agents".
---

# Share or publish an API

Everything you hand a consumer comes from the contract. Get the contract
right, then generate what they need from it, and regenerate when the
contract changes.

1. **Start from a contract that tells the truth.** It should cover auth,
   required inputs, every error with its body, paging, limits and examples for
   the cases callers handle. See **postman:design-an-endpoint**. Describe only
   behavior you verified or agreed. Invented certainty misleads callers.
2. **Pick what the consumer needs:**
   - **Docs** for people deciding how to call it.
   - **A mock** for teams building before it ships, or without credentials.
   - **An SDK** for callers in a specific language.
   - **An agent-ready contract** for AI agents. Agents choose operations and
     recover from errors using only the descriptions and examples they see.
3. **Decide the audience before exposure.** Who should see it: the team, the
   organization or the public? Ask before making anything public.
4. **Ship changes together.** When the API changes, update the docs, mock and
   SDK in the same change, so consumers never meet a contract the API no
   longer keeps.

## With Postman

- **Workspace.** `postman workspace push` publishes the repo's specs,
  collections, environments and mocks to the bound workspace, where teammates
  and their agents find them. Add a message that says what changed. Pushing
  doesn't make anything public. In CI, push only after merge, with
  `postman workspace push -y`, so unreviewed contracts never reach teammates.
  Keep the default strategy. `--push-strategy force-sync` deletes workspace
  items missing from the checkout, so get those deletions approved first.
- **Docs.** `postman collection publish <collection-id>` publishes a
  collection's documentation. Check the published page and its visibility
  afterwards.
- **Mock.** `postman mock generate <spec-or-collection>` builds a mock from the
  contract, `postman mock push` puts it in the service's own workspace, where
  other teams' simulations look first, and `postman mock deploy` gives callers
  that can't run it a URL. Deployed mocks are private unless `--public`.
  Building the mock itself is in **postman:run-against-mocks**.
- **SDK.** `postman sdk generate <spec-or-collection>` builds a client SDK.
  `postman sdk track` keeps your edits across regenerations, and
  `postman sdk connect` opens pull requests in a GitHub repository when the
  contract changes.
- **Agent readiness.** `postman spec ai-readiness <spec>` or
  `postman collection ai-readiness <collection>` scores how well an agent can
  find, call and recover with the API, and names the gaps. Fix the gaps that
  change a caller's behavior first, and rerun to show the score moved. Example
  and description fields are in **postman:verify-an-api-change**'s collection file reference. A score
  measures the contract, not whether the API works.

## Verification

Report what was published, where, and who can see it, with links. For a mock,
show it answering a documented success and a documented error. For an SDK,
show it compiling and making one call. For readiness, give the before and
after scores and the gaps that remain.
