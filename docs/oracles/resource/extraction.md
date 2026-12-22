# Fixed source extraction

## Purpose

Prevent partial or stale preview after evidence or permission loss.

```ts
hasValidExtractionSources([]) // → false
extractWorkItems(selection, ports) // → no result when writer authority is revoked before release
```

## Scope

Source selection, document preflight and writer generation at provider boundaries.

## Laws

### RES-EXT-01

Preflight one to three distinct pinned revisions before recognition. Require the same active writer scope before each provider call and before releasing any result.

## Authority

Resource Information extraction contract and file rules.

## Invariants

No partial release. No model call when the batch is invalid.

## State Transitions

Authorize, read all versions, recheck before each call and verify the final response.

## Edge Cases

Repeated file across versions, transfer and return, oversized bytes, missing object, provider rejection.

## Counterexamples

An earlier document was valid but the last document was missing. No recognition may start.

## Known Limitations

The byte provider verifies the stored digest. No external model is invoked here.

## Unresolved Design Decisions

No reimbursement or recovery policy for an already issued external call.
