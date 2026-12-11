---
name: make-a-breaking-change
description: Use before removing, renaming or retyping an endpoint, field, parameter, enum value, status code or auth rule that other code may call, or when versioning or deprecating an API. Decides whether the change is breaking, finds the callers outside this repository, and ships it so they keep working (additive change, deprecation window, versioning, migration). Use for requests such as "remove this field", "rename this endpoint", "is this change backward compatible" or "deprecate v1".
---

# Make a breaking change safely

A change is breaking if any existing caller, used as it is today, would now get
a different result. Tests in this repository pass either way. The callers that
break are usually somewhere else.

## Is it breaking?

Breaking changes include:

- removing or renaming an endpoint, field, parameter or enum value;
- making an optional input required, or narrowing what an input accepts;
- changing a type, a format, a default or the meaning of a value;
- changing status codes, the error body or auth requirements;
- changing ordering or paging that callers may rely on.

Usually safe: adding an optional input, adding a response field (unless
callers validate strictly), adding an endpoint, and accepting more than before.
When unsure, treat it as breaking.

## Ship it without breaking callers

1. **Find the callers.** Search this repository, then look beyond it. See
   **postman:find-api-owners-and-callers**. Note which callers use the thing
   that changes, and how.
2. **Prefer an additive path.** Add the new field or endpoint beside the old
   one and keep both working. This is often the whole change.
3. **Deprecate before you remove.** Mark the old thing deprecated in the
   contract and the docs, signal it at runtime with a `Deprecation` or
   `Sunset` header or a warning, and give callers a date and a migration note.
4. **Version only when the old and new can't live side by side,** and follow
   the versioning scheme the API already uses.
5. **Migrate the callers you own,** and tell the owners of the ones you don't.
6. **Remove the old path** only when no caller uses it. Check traffic or logs.
   A quiet search result doesn't prove that.

## With Postman

- `postman context-graph ask "<who calls this endpoint or field>" --wait`
  connects contracts, call sites and runtime traffic across your
  organization's repositories and workspaces. Confirm what it finds against
  the source before acting on it.
- A collection of checks for the current behavior, run before and after the
  change, shows exactly what callers will see differently. See
  **postman:verify-an-api-change**.
- Update the mock you publish in the same change, so callers' simulations
  meet the new contract. See **postman:share-an-api**.

## Verification

Report whether the change is breaking and why, the callers found and where
they were found, the path chosen (additive, deprecation or version), and the
checks that show existing callers still get what they got before. Name the
callers you could not check.
