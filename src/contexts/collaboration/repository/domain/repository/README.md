<a id="repository--repository--庫與歸屬--readme"></a>

# repository / repository · Repositories and ownership · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

[Governance](governance.ts), [authorization changes](grants.ts), and [directory disclosure](directory.ts) use only current facts. See [create-repository.ts](../../application/commands/repository/create-repository.ts), [manage-version-control.ts](../../application/commands/version-control/manage-version-control.ts), [manage-issue.ts](../../application/ports/in/issue/manage-issue.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="spec-驗收案例"></a>

<a id="驗收案例"></a>

### Verification cases

[Authorization directory](grants.ts) checks assignments against source Owner and current Team generation. Organization settings retain grant order; single-Repository rosters retain Team order. IAM still determines effective permissions. [Cross-organization and same-name Team recreation verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/domain/repository/repository.test.ts)

[Management use cases](../../application/commands/repository/manage-repository.ts) distinguish Owner from Maintain and determine available commands by source eligibility. Compare Repository ID and direct assignments before and after transfer.

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Transfer preserves Repository ID and clears Teams, direct roles, and summary read rights of the old source. Reevaluate summary and activity eligibility separately under the new source. Users with only original organization baseline permissions lose access.

[Responsibility boundary](#architecture) · [IAM roles](../../../../governance/iam/domain/authorization/permission.ts) · [Repository actions](access.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/repository/transfer-repository.test.ts)

[Removal rules](repository.ts) first exclude versions belonging to other Repositories and history that must be retained. Adapter checks one record per rule, stopping at the first blocking fact. On passing, [use case](../../application/commands/repository/manage-repository.ts) must still verify cross-source evidence and prepare dereferencing. [History and retention verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/domain/repository/repository.test.ts)
