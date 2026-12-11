---
name: handle-pagination-rate-limits-and-retries
description: Use when code must read every page of a list endpoint, stay under an API's rate limits, or retry failed calls without duplicating work, or when it gets 429s, 503s, timeouts, missing or repeated records. Takes the paging and limit rules from the API's own contract and headers, retries only what is safe to retry, and tests the failure paths on purpose instead of waiting for production to hit them. Use for requests such as "fetch all the records", "we keep getting 429" or "add retries to this client".
---

# Handle pagination, rate limits and retries

These are the bugs that pass a demo and fail in production: the second page
nobody fetched, the burst that trips a limit, the retry that charged a card
twice.

## Pagination

1. **Use the scheme the API documents:** cursor, page token, offset or `Link`
   header. Follow the cursor the response gives you. Don't compute the next
   one yourself.
2. **Stop on the API's signal,** such as an empty page, a missing cursor or
   `has_more: false`. Don't stop because a page came back short.
3. **Expect change during a crawl.** Offset paging can skip or repeat records
   while data changes. Deduplicate by id when it matters.

## Rate limits

1. **Read the limit from the API:** headers like `Retry-After`,
   `X-RateLimit-Remaining` and `RateLimit-Reset`, and the documented quota.
2. **Pace yourself.** Cap concurrency, and slow down as the remaining count
   drops, so you don't have to recover from 429s.
3. **On a 429, wait** as long as `Retry-After` says, or back off
   exponentially with jitter when it says nothing.

## Retries

1. **Retry only what is safe:** timeouts, connection resets, `429`, `502`,
   `503` and `504`. Don't retry other `4xx`. The request itself is wrong.
2. **Retry a write only if it is idempotent.** Use the provider's idempotency
   key when it has one. A timeout after a write may mean the write happened.
3. **Bound it.** Set a maximum number of attempts and a total deadline, use
   exponential backoff with jitter, and log each attempt.

## Prove the failure paths

Test the paths above on purpose. A test against the real API rarely returns a
429 or a timeout when you need one.

## With Postman

- `postman request --retry <n> --retry-delay <ms>` shows how a single call
  behaves under retries.
- **postman:run-against-mocks** runs the code against a stand-in for the API
  that injects latency, `429`, `503` or errors on demand, and shows which
  calls the code made. That is how to see that the client backs off, stops
  and doesn't double-write.
- A collection run can loop over pages by setting the next cursor in a script
  and calling the same request again.

## Verification

Report the paging scheme and stop condition used, the limits honored, which
failures are retried and how many times, and which of these you exercised.
State plainly whether that was against the real API or a simulation.
