---
name: check-responses-against-stored-data
description: Use when an API's responses must match what is actually stored (a database table, a catalog sheet, a ledger, a CSV of expected results), when checking that a write landed correctly, or when a report or sync looks wrong and you need to compare the API with the source of truth. Compares field by field with the stored record, queried rather than hard-coded, so the check follows the data as it changes. Use for requests such as "check the prices the API returns match the catalog", "verify the order was saved correctly" or "does the API agree with the database".
---

# Check API responses against what is stored

A test that hard-codes the expected value checks the API against your memory
of the data. Query the source of truth for each case, and compare.

1. **Name the source of truth** for each field: a table, a sheet, a ledger. If
   two sources disagree, that is the finding.
2. **Compare field by field,** with explicit rules for types and formats:
   numbers stored as text, rounding, time zones, null against missing, and
   ordering of lists.
3. **For writes, read the stored record back** after the call, by the id the
   API returned, and compare every field the API claims to have set. Check
   that nothing else changed.
4. **Cover the edge rows:** nulls, zero, the largest value, unicode, deleted
   or archived records.
5. **Read-only access to the store is enough.** Never run checks with
   credentials that can write to production data.

## With Postman

- A dataset makes the store queryable from tests. In a collection run with
  `--dataset <path>`, a test script queries the expected record and compares:

  ```js
  const { rows } = await pm.datasets('<datasetId>')
    .executeQuery('SELECT price FROM products WHERE sku = $1', [pm.variables.get('sku')]);
  const stored = [];
  for await (const r of rows) stored.push(r);
  pm.test('product exists in catalog', () => pm.expect(stored).to.have.lengthOf(1));
  pm.test('price matches catalog', () =>
    pm.expect(pm.response.json().price).to.eql(Number(stored[0].price)));
  ```

  `pm.datasets()` takes the manifest's `id`. A rejected query that nothing
  catches is silent, so assert on the rows. Building the dataset is covered in
  **postman:drive-tests-from-datasets**.
- To compare every record, run the collection once per row of a dataset view
  and compare `pm.iterationData` with the response.
- `postman dataset query <path> -q "<sql>"` lets you look at the stored data
  before writing the test.
- Saved test scripts follow **postman:verify-an-api-change**'s collection file reference. A saved `data-request`
  that queries a database or file directly is described in
  [reference/data-request-files.md](reference/data-request-files.md).

## Verification

Report the source of truth, the records compared, the comparison rules for
types and formats, and the mismatches found with their ids. A passing
comparison holds for the rows compared, so say how many.
