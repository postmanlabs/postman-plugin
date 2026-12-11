---
name: work-with-webhooks
description: Use when writing, debugging or testing code that receives webhooks or callbacks from another system (payments, Git hosting, chat, CRMs), getting those events to localhost, replaying an event after a fix, or testing the webhooks your own API sends. Captures real deliveries exactly as sent, so a sender problem can be told from a connectivity or handler problem, and handlers are tested against real events instead of invented ones. Use for requests such as "get Stripe events to localhost", "replay that event after my fix" or "test the webhooks our API sends".
---

# Work with webhooks and callbacks

A webhook handler is an API endpoint someone else calls, on their schedule,
with their retries. Test it with what they actually send.

1. **Verify the signature first,** with the sender's documented scheme and
   the raw body. Parsing and re-serializing the body breaks signatures.
2. **Acknowledge fast.** Return `2xx` once the event is verified and queued,
   and do slow work afterwards. Senders time out and retry.
3. **Deduplicate.** Senders deliver at least once, and replays re-send the
   same event. Use the sender's event id.
4. **Acknowledge events you ignore** with a `2xx`, so the sender stops
   retrying. Reject malformed or unauthenticated requests.
5. **Test with real deliveries.** Use the sender's test mode, such as
   `stripe trigger` or a GitHub redelivery, or a recorded event. A payload
   written to match your handler only proves they agree with each other.
6. **Timestamped signatures expire.** Stripe and Slack reject events older
   than about five minutes, so send a fresh one rather than loosening the
   check.

## With Postman

- `postman webhook create` gives a public URL,
  `https://<webhookId>.webhook.pstmn.io`, that records every request with its
  raw headers and body, even while nothing is forwarding. Reuse one webhook
  across sessions, so the sender is registered once; `postman webhook list`
  finds it.
- `postman webhook forward <webhookId> <port>` sends each delivery to a local
  port. It runs until stopped, so run it in the background. See
  [reference/forwarding.md](reference/forwarding.md).
- `postman webhook requests list` shows whether a delivery reached the URL at
  all, which separates a wrong URL from a forwarding or routing problem.
  `requests describe` shows it exactly as sent, and `requests replay` sends it
  again after a fix. Replays reach your handler, side effects included.
- Webhook scripts can validate each delivery with `pm.test`; see
  [reference/webhook_scripts.md](reference/webhook_scripts.md). To test the
  webhooks your own API sends, subscribe a Postman webhook to them; see
  [reference/outbound_webhooks.md](reference/outbound_webhooks.md).
- Webhook commands need a session. Ask before `postman webhook delete`,
  because a sender still registered to the URL starts failing.

## Verification

Report the URL with its path, a captured delivery, the handler's response and
what it did with the event, including a replay or redelivery when relevant.
For local forwarding, hand over the two commands that restart the loop: start
the service, then `postman webhook forward <webhookId> <port>`.
