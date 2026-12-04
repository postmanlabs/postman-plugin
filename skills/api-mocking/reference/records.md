# Answering from real records

When the data an API serves already lives in a sheet, a CSV or a database
table, have the handler query a dataset per request instead of returning
hand-written JSON: it returns real ids, prices and edge cases, and the same
rows feed the API's tests, CI and monitors. **datasets** builds the
`.dataset.yaml`.

`mock run --dataset <that file>` gives the handler `pm.datasets('<datasetId>')`,
which takes the `id:` from that file, not its name or path. It works signed out
for file sources, and a `--ref-only` source serves edits to the file without a
restart.

```js
// Parameters bind to $1, $2, ... in order.
const { rows } = await pm.datasets('<datasetId>')
  .executeQuery('SELECT * FROM products WHERE sku = $1', [sku]);
const found = [];
for await (const r of rows) found.push(r); // rows can be read only once
if (!found.length) { res.writeHead(404); return res.end(); }
res.writeHead(200, { 'Content-Type': 'application/json' });
res.end(JSON.stringify(found[0])); // CSV values are text: "price":"9.99"
```

With `interceptRequests: true`, a failed query, such as a wrong id, answers
`500` with the reason. Writes followed by reads still belong in `pm.state`.

For a demo or a frontend that writes and reads back data seeded from those
rows, `mock generate --dataset` bakes up to 20 rows per table into a stateful
handler. It needs a sign-in and sends the rows to Postman, so use fixture data,
and rerun with `--update` after the data changes.
