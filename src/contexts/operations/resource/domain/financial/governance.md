# Finance

現行子域「費用核銷與結算」首批涵蓋組織費用申請與獨立人工核銷。

[Resource.Financial](model.md) 統一維護財務與 Points 的模型、用例、Operation 契約及原集合；每個帳本僅接受企業發行者。Points 為 Financial 內唯一帳本模組。

[原幣核銷與來源](model.md#原幣核銷與來源) · [模型入口](model.md) · [Port](ports.md) · [集合清冊](../../firestore-collections.json) · [職責移交](../../../../responsibility-transfer.md)

## 擴展與生效條件

詳見 [Resource 權威規則](model.md#擴展與生效條件)。

## Points First 財務治理

詳見 [Resource 權威規則](model.md#points-first-財務治理)。

### 歷史與操作選擇

詳見 [Resource 權威規則](model.md#歷史與操作選擇)。

## 簽退審核

詳見 [Resource 權威規則](model.md#簽退審核)。

### 簽退費率

詳見 [Resource 權威規則](model.md#簽退費率)。

### 審核與查詢

詳見 [Resource 權威規則](model.md#審核與查詢)。

## Applicable agent constraints

## Points-first financial governance

- **MUST** Express new internal allocations, claims and rewards in positive safe-integer Points; preserve published original-currency claims and exact minor units without conversion. Separate financial intent, capacity, confirmed transactions and balances.
- **MUST** Identify issuer, budget-bearing resource, holder, Actor, ownership and affiliation generations separately. Allocation does not transfer ownership, create Points or grant eligibility.
- **MUST** Conserve parent/child capacity; reject over-allocation, overspending and reclaim/reduction below outstanding commitments or consumption. Never charge the same capacity twice.
- **MUST** Bind immutable intent identity, exact amount, scope, beneficiary and fixed evidence; revalidate source authorization, generations, evidence, deduplication, retention and decision eligibility in the original transaction.
- **MUST** Commit required budget consumption, decision and resulting Points transaction together; keep the structured reference to the confirmed transaction. Restore only the explicitly adopted amount to its original allocation exactly once on reversal.
- **MUST NOT** Activate unresolved budget applicability, approval, reservation, restoration, expiry, exchange or settlement policy. Never mark claims paid from chat confirmation or requests.
- **MUST** Validate original-currency amounts and independent review, approval replay and authorized summaries; aggregate exact minor units by currency.
- **SHOULD** Verify organization-member submission in an Organization Repository and approval by another valid direct Owner; validate fixed receipt revisions through Resource.Information.
- **SHOULD NOT** Introduce exchange or settlement before reconciliation and retention are defined.
- **MAY** Read approved claim summaries when review policy is explicit and current permissions pass.
- **MUST** For [checkout review](model.md#簽退審核), treat completed sessions as evidence only; deduplicate by session, pin both generations, authorized budget rate and estimate at creation. Never accept an Activity rate or reprice; issuance requires independent authorization and exact positive amount.

## Points ledger

- **MUST** Use Enterprise as new issuer; organizations issue only with current affiliation generation, explicit delegation, valid Owner eligibility and their own roster.
- **MUST** Use enterpriseId + userId as the consistency boundary; verify Account, IAM, delegation, holder, balance, receipt and original transaction in one transaction. Append immutable entries and atomically update balance; paginate by account sequence. An organization can distribute points only under an active enterprise authorization.
- **MUST NOT** Modify/delete established transactions, mix enterprises, trust client balances, or disclose other holders' enterprise balances and cross-organization transactions to delegated organizations.
- **MUST** Verify full reversals, replay, conflicts, nonnegative safe integers, revocation, reaffiliation and pagination.
- **MUST NOT** Infer currency, wages, presence, participation, work completion or fulfillment from Points.
- **MUST** Use the sole ledger for issued balances and transactions; budget or approval does not replace ledger authorization or grant inspection rights. Budget-governed movements require the admitted operation, structured business-intent identity and receipt; apply activated constraints to direct calls and replay, not caller assertions.
- **MUST NOT** Add parallel ledgers, cash conversion, organization wallets or transfer semantics to represent allocations; retain the active issuer/holder model.
