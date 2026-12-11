---
name: call-and-debug-apis
description: Use when sending an ad-hoc API request, or when a request fails or returns something unexpected (4xx, 5xx, wrong body, CORS, TLS, redirects, timeouts) and you need to find out why. Reproduces the call outside the application, changes one thing at a time and reads the full exchange, so the cause is found instead of guessed. Works for HTTP, gRPC and GraphQL. Use for requests such as "call this endpoint", "why does this return 401" or "this request works in curl but not in my app".
---

# Call and debug APIs

A failing call has one cause, in one of four places: the request the code
actually sent, the network between, the server, or how the code read the
response. Narrow it to one place before you change code.

1. **Reproduce outside the app.** Send the same method, URL, headers and body
   from the terminal. If that works and the app fails, the difference is in
   what the app sends. Log or capture the app's real request and compare.
2. **Read the whole exchange:** status, headers and body, plus redirects and
   the TLS handshake when they apply. An error body usually names the problem.
   A `200` can still carry an error, and a `4xx` can be correct behavior.
3. **Change one thing at a time.** Auth, then headers, then body, then URL.
   Change two and you won't know which fixed it.
4. **Read the status family:**
   - `401` is missing or bad credentials. `403` is valid credentials without
     permission.
   - `400` or `422` is the payload. Compare it field by field with the contract.
   - `404` can mean a wrong base path, wrong environment or wrong id.
   - `429` and `503` are about load. See
     **postman:handle-pagination-rate-limits-and-retries**.
   - CORS errors only happen in browsers. The server's preflight response is
     the thing to read.
5. **Fix it in the code,** then send the code's request again to confirm.

## With Postman

- `postman request [METHOD] <url>` sends a request with auth helpers,
  environments, retries, scripts and `--verbose` output of the full exchange.
  `postman request grpc` and `postman request graphql` do the same for those
  protocols. `postman request --help` lists the flags.
- A saved request file (`*.request.yaml`) runs with its collection's auth,
  variables and scripts: `postman request <file>`. Reuse one before you
  rebuild the call by hand.
- `postman collection import` turns a cURL command or a HAR capture from the
  browser into a request you can rerun and change.

Save the call as a request only when someone will run it again; a one-off
answer needs no saved file. **postman:verify-an-api-change** covers saved
checks.

## Verification

Report the request that reproduced the problem, the cause and where it was,
the fix, and the response that shows it fixed. Keep tokens out of what you
paste.
