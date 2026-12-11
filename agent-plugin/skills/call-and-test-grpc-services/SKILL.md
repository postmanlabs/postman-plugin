---
name: call-and-test-grpc-services
description: Use when calling, debugging or testing a gRPC service, from .proto files, a compiled descriptor set or server reflection, including streaming methods, metadata, deadlines and status codes. Discovers the real service definition, builds a valid message from it, and asserts on gRPC status and messages rather than on transport success. Use for requests such as "call this gRPC method", "what methods does this server expose" or "why does this RPC return UNAVAILABLE".
---

# Call and test gRPC services

gRPC is typed end to end. Most failures are a wrong service definition, a
message that doesn't match it, missing metadata, TLS settings, or a deadline.

1. **Get the definition.** Use the `.proto` files the service publishes, with
   their import paths, a compiled descriptor set, or server reflection when it
   is enabled. Use the same version the server runs.
2. **List and describe before calling.** Find the fully qualified method
   (`package.Service/Method`), its request and response types, and whether it
   is unary, server streaming, client streaming or bidirectional.
3. **Build the message from the type,** not from memory. Unset fields take
   default values and don't appear on the wire, so "missing" and "zero" look
   the same.
4. **Send metadata and a deadline** the way the real client does: auth,
   tenant, tracing. A call with no deadline can hang.
5. **Read the status, not just the transport.** gRPC returns status codes
   (`OK`, `INVALID_ARGUMENT`, `UNAVAILABLE`, `DEADLINE_EXCEEDED` and more)
   with a message, and often details. Assert on them.
6. **For streams,** assert on the count, order and content of messages, and on
   the final status.

## With Postman

- `postman request grpc <host:port> --list-methods` lists services and
  methods from reflection, and a method with `--describe` prints a message
  template to fill in. `--proto <file>` with `--import-path`, or
  `--protoset <file>`, uses a definition instead of reflection.
- `postman request grpc <host:port> <package.Service/Method>` calls a method.
  `--script-on-message` checks each streamed message and
  `--script-after-response` asserts on the final status with `pm.test`.
  `postman request grpc --help` has TLS, metadata and output options.
- A saved `grpc-request` file keeps the method, message, metadata and scripts
  for reruns. Its fields are in
  [reference/grpc-request-files.md](reference/grpc-request-files.md).

## Verification

Report where the definition came from, the method and message sent, the
status code and messages received, and the assertions that passed. Name
streaming behavior you didn't exercise.
