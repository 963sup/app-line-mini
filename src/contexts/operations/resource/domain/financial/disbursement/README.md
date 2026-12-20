<a id="finance--disbursement--撥款意圖--readme"></a>

# finance / disbursement · Disbursement intent · README

[Charter](../governance.md) · [Domain model](../model.md) · [Operations and verification](../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Delivery transaction first checks checkout evidence, session identity, and start/end times. Stop without creating a pending review record if any is invalid.

- Affiliation, Repository, and actor eligibility still valid? (No) → Do not create pending review record; Affiliation, Repository, and actor eligibility still valid? (Yes) → Same-generation Repository budget valid?; Same-generation Repository budget valid? (No) → Do not create pending review record.
- Same-generation Repository budget valid? (Yes) → Session already has pending review or later record?; Session already has pending review or later record? (Yes) → Do not create pending review record; Session already has pending review or later record? (No) → Create pending, approved points null.

Deduplicate by enterprise ID and session ID. Enterprise affiliation and Repository ownership generations must both match; Repository unarchived; actor still on roster with full Repository read access. If a rate is configured for the Repository budget, fix rate and estimate upon creation. Do not backfill when eligibility or budget mismatches; retry transient storage failures. Pending review neither reserves allowance nor awards points. [Checkout review](../governance.md#簽退審核) · [Approval and execution](#spec-對照案例)

[Disbursement operations](../../../../application/resource-operate-disbursement.command.ts) · [Checkout event handling](../../../../application/resource-receive-checkout.handler.ts) · [Transaction dependencies](../../../../application/resource-disbursement-dependencies.out-port.ts)

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

Verify payment requests, checkout review, and points transactions.

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Financial intent approval (payment request) → Use fixed original amount; Financial intent approval (pending checkout) → Eligible reviewer specifies valid points; Use fixed original amount & eligible reviewer specifies valid points → Atomically consume budget and write Points transaction upon execution; Atomically consume budget and write Points transaction upon execution (replay after success) → No duplicate posting; external payment requires separate evidence, outside this operation.

[Responsibility boundary](#architecture) · [disbursement.ts](../../../../domain/resource-financial-disbursement.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/finance-disbursement.test.ts)

Synthetic rate recommends 7 points per completed 15 minutes. Horizontal axis shows sampled time points.

Example estimate (7 points per completed 15 minutes): 0, 14, 15, 29, 30, and 45 minutes correspond to 0, 0, 7, 7, 14, and 21 points; recommended values are not actual payments.

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Distinguish payment intent from actual payment evidence, including operation and test paths.
