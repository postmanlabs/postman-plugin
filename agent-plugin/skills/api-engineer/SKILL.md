---
name: api-engineer
description: Use for any task where code calls, builds, runs or tests an API, when it isn't clear which narrower Postman skill fits. Everyone who calls an API is an API engineer, so this covers a script, frontend or cron job calling an API as much as a service exposing one, over HTTP, gRPC, GraphQL, WebSocket, Kafka, MQTT, SOAP or MCP. Routes the task to the one skill shaped like it. Use for requests such as "call this API", "add an endpoint" or "why is this API failing".
---

# API Engineer

Pick the skill shaped like the task and load it. Load one skill first and
chain others only when the task moves into their ground. Each skill teaches the
practice first and names the Postman command that makes it cheaper; it works
even when the agent never runs `postman`.

## Calling APIs

| Task | Skill |
| --- | --- |
| Learn what an unfamiliar API offers and how it behaves | **postman:explore-an-api** |
| Add a public or partner API to the code | **postman:integrate-a-third-party-api** |
| Send a request, or work out why one fails | **postman:call-and-debug-apis** |
| Get tokens, keys or OAuth right without leaking them | **postman:handle-auth-and-secrets** |
| Read every page, stay under rate limits, retry safely | **postman:handle-pagination-rate-limits-and-retries** |
| Write a script, job or automation that calls APIs | **postman:write-api-scripts** |
| Move to another provider or a new API version | **postman:switch-api-providers-or-versions** |

## Building APIs

| Task | Skill |
| --- | --- |
| Add or change an endpoint, contract first | **postman:design-an-endpoint** |
| Remove or reshape something callers rely on | **postman:make-a-breaking-change** |
| Prove a change or bug fix works | **postman:verify-an-api-change** |
| Give others docs, a mock, an SDK or an agent-ready contract | **postman:share-an-api** |

## Running APIs

| Task | Skill |
| --- | --- |
| A live API is failing or slow | **postman:triage-a-failing-api** |
| Check an API on a schedule and alert on failure | **postman:set-up-api-checks-and-alerts** |
| Measure behavior under load | **postman:load-test-an-api** |
| Gate pull requests on API checks | **postman:add-api-checks-to-ci** |

## Beyond HTTP

The skills above work for any protocol. These add what is specific to one.

| Task | Skill |
| --- | --- |
| gRPC, from proto files or reflection | **postman:call-and-test-grpc-services** |
| GraphQL queries, mutations and schemas | **postman:write-and-debug-graphql** |
| Kafka topics and MQTT messages | **postman:produce-and-consume-kafka-and-mqtt** |
| WebSocket and Socket.IO connections | **postman:test-websocket-and-socketio** |
| SOAP and WSDL services | **postman:work-with-soap-services** |
| MCP servers | **postman:test-mcp-servers** |

## Working with data

| Task | Skill |
| --- | --- |
| Run the same checks over many rows from a CSV, sheet or database | **postman:drive-tests-from-datasets** |
| Check what an API returned against what is stored | **postman:check-responses-against-stored-data** |
| Put test data in place, and clean it up, through the API | **postman:seed-and-reset-test-data** |

## Working with dependencies

| Task | Skill |
| --- | --- |
| Run code against mocks or simulated services, failures included | **postman:run-against-mocks** |
| Find who owns an API or who calls it | **postman:find-api-owners-and-callers** |
| Receive, debug or send webhooks and callbacks | **postman:work-with-webhooks** |

## Setup

| Task | Skill |
| --- | --- |
| The user wants Postman files and a workspace in the repo, or the CLI is missing | **postman:set-up-postman-in-a-repo** |

Skills that write collection, environment or globals files carry the file
reference for what they write.

Setup is for when the task needs saved Postman assets. A question, a one-off
call or a code change that only needs an answer needs no `postman init`.

## Working rules

1. Take an API's behavior from its contract, its docs or a real response, not
   from memory. A call you sent beats a call you remember.
2. Proceed with reversible work and show the result. Ask first only before
   something hard to undo: deleting a resource, pushing to a shared workspace,
   making a mock or doc public, sending load at a shared service.
3. `postman <command> --help` is the reference for flags. The skills say which
   command to reach for and why, and leave syntax to the CLI.

## Feedback

When the CLI or a skill misleads you during real work, file it with
`postman feedback` after the user's task is done. Include a sanitized
reproduction, and no secrets, user data or proprietary content.
