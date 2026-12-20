<a id="repository--repository--庫與歸屬--readme"></a>

# repository / repository · Repositories and ownership · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

[Governance](../../../domain/repository-governance.model.ts), [authorization changes](../../../domain/repository-grants.policy.ts), and [directory disclosure](../../../domain/repository-directory.model.ts) use only current facts. See [create-repository.ts](../../../application/repository-create-repository.command.ts), [manage-version-control.ts](../../../application/repository-manage-version-control.command.ts), [manage-issue.ts](../../../application/repository-manage-issue.in-port.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="spec-驗收案例"></a>

<a id="驗收案例"></a>

### Verification cases

[Authorization directory](../../../domain/repository-grants.policy.ts) checks assignments against source Owner and current Team generation. Organization settings retain grant order; single-Repository rosters retain Team order. IAM still determines effective permissions. [Cross-organization and same-name Team recreation verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/domain/repository/repository.test.ts)

[Management use cases](../../../application/repository-manage-repository.command.ts) distinguish Owner from Maintain and determine available commands by source eligibility. Compare Repository ID and direct assignments before and after transfer.

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Transfer preserves Repository ID and clears Teams, direct roles, and summary read rights of the old source. Reevaluate summary and activity eligibility separately under the new source. Users with only original organization baseline permissions lose access.

[Responsibility boundary](#architecture) · [IAM roles](../../../../governance/domain/iam-authorization-permission.policy.ts) · [Repository actions](../../../domain/repository-access.policy.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/repository/transfer-repository.test.ts)

[Removal rules](../../../domain/repository-definition.model.ts) first exclude versions belonging to other Repositories and history that must be retained. Adapter checks one record per rule, stopping at the first blocking fact. On passing, [use case](../../../application/repository-manage-repository.command.ts) must still verify cross-source evidence and prepare dereferencing. [History and retention verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/domain/repository/repository.test.ts)
