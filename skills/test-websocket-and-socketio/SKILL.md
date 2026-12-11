---
name: test-websocket-and-socketio
description: Use when connecting to, debugging or testing a WebSocket or Socket.IO endpoint (handshake failures, auth on connect, messages or events not arriving, disconnects, reconnects, ordering). Checks the handshake separately from the message exchange, matches the client's protocol and version to the server's, and asserts on what arrives within a time limit. Use for requests such as "connect to this WebSocket", "why does my socket keep disconnecting" or "test the chat events".
---

# Test WebSocket and Socket.IO connections

A socket test has three parts: the handshake, the exchange and the close.
Check each one separately, because a failure in one looks like silence in the
others.

1. **Handshake.** WebSocket starts as an HTTP upgrade. Check the URL scheme
   (`ws` or `wss`), path, auth header, cookie or query token, `Origin` and
   subprotocol. A `401`, `403` or `404` during the upgrade is an HTTP problem,
   so debug it like one; see **postman:call-and-debug-apis**.
2. **Match the protocol.** Socket.IO is not plain WebSocket. It has its own
   framing, events, acknowledgements and namespaces, and client and server
   versions must be compatible (v2, v3 and v4 differ). A plain WebSocket
   client can't talk to a Socket.IO server.
3. **Exchange.** Subscribe or join first, then send. Assert on the messages
   or events that arrive within a time limit: their content, order and count.
   For Socket.IO, also check the acknowledgements.
4. **Lifecycle.** Test what the code depends on: heartbeats, idle timeouts,
   reconnects and resubscribing after a reconnect, and the close code.

## With Postman

- Saved `websocket-request` and `socket.io-request` files keep the URL,
  headers, events and messages, so the Postman app can open the connection
  again. Their fields are in
  [reference/websocket-and-socketio-request-files.md](reference/websocket-and-socketio-request-files.md).
- The CLI's `collection run` skips WebSocket and Socket.IO requests as
  unsupported (measured on CLI 1.97.0). Test them from the terminal with a
  client such as `websocat` or `wscat`, or a short script using the
  `socket.io-client` version that matches the server.
- When the socket's auth is a token from an HTTP API, get that token with
  `postman request` and pass it to the client. See
  **postman:handle-auth-and-secrets**.

## Verification

Report the handshake result, the messages or events sent and received with
timing, acknowledgements, and how the connection closed. Name lifecycle
behavior you didn't test, such as reconnects.
