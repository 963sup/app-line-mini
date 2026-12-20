<a id="積分交易"></a>

# Points transactions

- **MUST** Have every ledger Adapter reuse the deduplication identity defined by the [transaction model](../../../../../domain/resource-financial-points-transaction.model.ts). Verify the original transaction and balance on replay of a reversal request.
