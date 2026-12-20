<a id="iam--identity--身分綁定--readme"></a>

# iam / identity · Identity binding · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [register-line.ts](../../../application/iam-register-line.out-port.ts), [registered-line-identity.ts](../../../application/iam-registered-line-identity.service.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="spec-驗收案例"></a>

<a id="驗收案例"></a>

### Verification cases

Check repeated binding of the same external identity.

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

LINE login has primary binding A? (No, evidence only) → Cannot obtain account; LINE login has primary binding A? (Yes) → Which account does the evidence identify?; Which account does the evidence identify? (A) → registered, obtain A's UID; Which account does the evidence identify? (Cannot obtain the account) → conflict.

[Responsibility boundary](#architecture) · [line-binding.ts](../../../domain/iam-identity-line-binding.model.ts) · [LINE cross-entry cases (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/firebase/line-identity.spec.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Check repeated binding of the same external identity, including operation and test paths.
