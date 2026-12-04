# Injecting dependency failures

Choose failures from the outcome the user needs to understand. A failure
before a write, a timeout after a write that may have completed, and a failure
during compensation expose different risks: lost work, duplicate writes,
unreleased resources. Isolate one failure to attribute the result; combine
failures, or model partial completion, when the question depends on their
interaction. The injection must represent the event under investigation:
delaying a response alone doesn't show whether a write completed before the
timeout.

| Failure | How |
| --- | --- |
| Unreachable | Point its base URL at a port nothing listens on. Needs the one-port run, since under `--proxy` the base URLs are the point. |
| Hanging | Give its member a `latency` condition longer than the client's timeout. A client with no timeout is the finding: Node's `fetch` waits about five minutes, so report it rather than wait. |
| An error with a JSON body | The `error` condition. |
| An error with an HTML body, as proxies send | A copy of its mock whose default handler answers `500` with HTML. No condition does this. |

Only `overrides.conditions` on a member change it. Members always serve their
default handler and ignore `x-mock-scenario`, and a `scenarios` entry with only
a `path`, as the Postman app writes, does nothing. The fields and the other
conditions are in [sim_yaml_schema.md](sim_yaml_schema.md).

An injected failure never reaches the mock and isn't logged, so judge it by
what the caller did, and read the other members' requests for side effects,
such as stock reserved and never released.
