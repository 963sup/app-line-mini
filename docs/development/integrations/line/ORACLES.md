# LINE behavioral verification

Follow the [repository Oracle governance](../../workflow/codex.md#tanstack-oracles) and installed version-matched skills. Reuse the [generated catalog](../../../oracles/README.md); do not duplicate or edit generated laws here.

| Concern                     | Existing evidence to inspect                                              |
| --------------------------- | ------------------------------------------------------------------------- |
| Actor and source operations | [line-operations](../../../oracles/integration/line-operations.md)        |
| Event intake and replay     | [line-events](../../../oracles/integration/line-events.md)                |
| Command help                | [line-command-help](../../../oracles/integration/line-command-help.md)    |
| Identity registration       | [line-registration](../../../oracles/iam/line-registration.md)            |
| Dispatch                    | [dispatch](../../../oracles/integration/dispatch.md)                      |
| Access and delivery         | [access-delivery](../../../oracles/integration/access-delivery.md)        |
| Participation               | [issue-participation](../../../oracles/repository/issue-participation.md) |

The catalog defines actual reach. In particular, LINE-ACTOR-01 directly checks actor predicates; separate entry integration tests cover source outcomes. Neither proves external LINE delivery.

## Candidate investigation dimensions

For a changed behavior, investigate equivalent source intent across supported entries (with identical verified identity, scope and inputs), actor integrity, resource isolation, replay, authorization, delivery isolation, privacy, outcome fidelity and entry-hint isolation. These are investigation prompts, not newly approved laws or coverage claims. Confirm authority and a distinguishing witness before proposing a law; use independent expectations, calibration and mutation checks as required by the repository governance. Keep platform rendering, real device and Channel verification separate.
