<a id="iam--user--使用者帳戶--readme"></a>

# Organization / Account · User accounts

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [list-my-accounts.ts](../../../application/organization-list-my-accounts.out-port.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Personal account identity (two people have the same display name) → Identify by respective UIDs; Personal account identity (display name changes) → Original User ID unchanged; Personal account identity (platform-wide unique name) → Managed by Username.

[Responsibility boundary](#architecture) · [user.ts](../../../domain/organization-account-user.model.ts) · [Account projection](../../../application/organization-list-my-accounts.query.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/application/directory/list-my-accounts.test.ts)

<a id="spec-圖解"></a>

<a id="圖解"></a>

### Diagram guide

Fields express conceptual relationships only; storage formats follow the source model.

User: +String uid, +String displayName; Username: +String name; Username → User: resolve to stable identity.

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Distinguish account identity from mutable names, including operation and test paths.
