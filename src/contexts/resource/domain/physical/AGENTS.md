<a id="physical--存量與保管"></a>

# Physical · Stock and custody

- **MUST** Use the [model](model.md) to verify individual item uniqueness, quantity-batch balances, and conservation during transfers between locations. Use unrecognized inventory actions and per-item quantities in individual-item batches to verify consistency between writes and history. Custody transfers do not change ownership, and operation references cannot prove that items have been issued for use.
- **MUST** Verify that stale versions do not overwrite newer inventory changes, conflicting time slots cannot form exclusive commitments, and an unresolved adjacent-slot policy cannot be activated by Activity or booking proposals.
