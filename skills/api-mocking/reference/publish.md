# Publishing a mock for other teams

Pushing, deploying and making a mock public follow **api-engineer**'s
Autonomy.

- **Push it to the service's own workspace,** the one this repository is bound
  to or the one the user names, never one chosen by a name match: other teams'
  simulations look there. Signed out with no session, the push fails with
  `Authentication required`; after `postman init --json` it lands in a
  temporary workspace the user keeps by claiming it (**workspaces**' "Claiming
  the work"). Change the mock in the same PR as the API and run the API's
  collection against it, so the reviewer sees the contract change and the mock
  callers will get side by side.
- **Deploy only when a caller needs a URL.** The server takes a slug of 3–32
  lowercase letters, digits and single hyphens, starting and ending with a
  letter or digit; the CLI accepts more, and its default can be too long. It's
  private: callers send an API key as `x-api-key`, or, if they can view the
  workspace, an access token as `x-access-token`. Deploying needs a paid plan
  or the temporary session from `postman init`. A team's first server can take
  minutes to answer, and teams that review deploys hold them for approval.
  Each later `push` changes what every caller of the server gets, so treat it
  as a release.
- **Write it for where it runs.** A mock server runs each scenario as one file
  with Node's built-ins other than `fs` and `child_process`. It has no local
  `require`s, no `pm.mock` examples, no environment, no console output, and no
  caller `authorization`, `cookie` or `x-api-key` headers. A mock that relies on
  any of these works locally and breaks once deployed.
- **`--public`** serves the mock and its data to anyone with the URL, and a
  scripted redeploy can't make it private again.
- **State on a server:** a deployed mock isolates each caller. A caller that
  keeps neither the same `x-mock-session` nor the `pm_mock_session` cookie
  starts from the seed on every request, so its `POST` and later `GET` never
  meet. An unknown `x-mock-scenario` is a `404` on a server, where locally it
  falls back to the default.
