# Repository

- **MUST** Test actual Owner, current read eligibility, archival and reread after transfer when changing repository resources; resolve repository-local numbers in the correct namespace.
- **MUST** Reuse source events and consumer transactions for new cross-context reactions; verify atomic business commit and pending work, and no duplicate effect from replay of the same event.
- **MUST** Keep graph commands and Ports in issue-relation-graph and individual Issue state in issue; preserve named direction, authorization and graph version when changing cross-repository endpoints. [Model](model.md) · [Ports](ports.md)
- **MUST** Allocate destination Issues and repository-local numbers through existing Repository creation transactions; cross-context use cases independently determine eligibility and commit outcomes.
- **MUST NOT** Duplicate source writes or permission evaluation.
- **MUST** Keep evidence relationships in Issue; obtain files, fixed revisions and file existence through named Content entry points.

- **MUST** Separate Issue content revision from work-state and comment versions; preserve original creation intent across later edits, and record actual accepted changes without reconstructing history.
