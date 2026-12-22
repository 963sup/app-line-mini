# ADR-0007 · Platform decisions

Accepted for the private account language. Other platform boundaries remain candidates. Extends [0003](0003-strategic-boundaries.md) and [0006](0006-semantic-evidence.md).

## Decision and alternatives

A signed-in person chooses the presentation language across sessions. Removing the profile page or LINE leaves that choice intact. Public identity, device fallback and notification eligibility change independently. Co-location in a profile POST and a users document had placed this private decision in Social. Keeping it there makes private preference changes part of a public model. A shared settings bag would erase authority, while a new document introduces a second lifecycle and deletion race. Keep one field and split the command at composition.

## Business authority and consistency

For each row the actor initiates the transition. The named context owns the decision and its counterexamples. Preserve the stated commit boundary on retry. Use [strategy](../../../src/contexts/strategy.json) for activation and the [domain map](../../../src/contexts/domain-map.md) for module-level decisions.

| Area and context             | Actor and decision                                                        | Fact, consistency and rejection                                                                                                                                              |
| ---------------------------- | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Governance · IAM             | Principal authenticates or redeems a grant                                | Recheck binding and current authority. Reject stale identity or revoked scope.                                                                                               |
| Governance · Organization    | Owner changes roster, affiliation or username                             | Account, ownership and membership versions guard the write. Preserve last owner.                                                                                             |
| Collaboration · Repository   | Contributor changes content, issues, review, references or delivery       | Repository rights and source revision govern the source transaction. Recheck consent on delivery.                                                                            |
| Collaboration · Gist         | Author publishes or revises                                               | Keep visibility and publication revision together. No repository grant by implication.                                                                                       |
| Collaboration · Project      | Planner tracks a linked item                                              | Validate source and link version. A planning change cannot write the source issue.                                                                                           |
| Operations · Resource        | Custodian allocates or consumes                                           | Financial commitments, Information evidence, Intangible usage and Physical custody keep their own limits. Human remains a classification pending an independent reservation. |
| Operations · Workforce       | Participant or reviewer records attendance, movement, leave or correction | Shift, break and working-time evidence use business dates. A schedule does not reserve capacity.                                                                             |
| Engagement · Social          | Member changes public status, follow or bookmark                          | Respect status expiry, direction and publication visibility. A sponsor link grants no benefit.                                                                               |
| Engagement · Recognition     | Eligible subject receives recognition                                     | Preserve first award identity across replay. No role grant.                                                                                                                  |
| Communication · Channel      | Participant binds or confirms conversation evidence                       | Respect destination generation, presence and evidence eligibility.                                                                                                           |
| Communication · Notification | Recipient subscribes or receives reminder, inbox item or digest           | Recheck eligibility and source access at delivery. Do not revive revoked evidence.                                                                                           |
| Platform · Preference        | Person sets private language                                              | Match authenticated and expected subject before one existing-document transaction. No implicit creation, public field or timezone change.                                    |

## Deferred boundaries and acceptance tests

- Integration needs an installation independent of identity and destination. Today IAM line-binding consent and Channel pairing have different subjects. Require revoke, rebound generation, reduced scope and replay tests before transfer.
- Automation needs an actor-defined workflow with an independently cancellable execution. Repository actions, Project dates, Workforce shifts and Notification reminders keep their decisions. Require duplicate triggers, expired leases, late cancellation, reauthorization and partial failure tests.
- Audit needs separately controlled evidence access or retention. Keep revisions, receipts and usage evidence with their source. Require loss, redaction and revoked-reader tests.
- Administration needs a distinct operator and service policy. Enterprise review is a [proposal](../../design/platform/review.md). Require scope and bypass tests. Neither environment flags nor resource limits grant operator privileges.
- Payroll needs independent settlement facts. Sponsorship needs an actual benefit commitment. Defer both until terms, authority and reversal evidence exist.

## Dependency and migration

IAM supplies the authenticated subject. Preference publishes the locale vocabulary to the profile parser. Bootstrap injects the existing writer. Organization keeps account custody. Session and messaging consume a presentation projection. The adapter isolates Firebase, and vendor clients, token storage, vector indexing, telemetry, workflow runners and CI stay technical. Knowledge validity and inference budgets stay in Resource. Directory, search, analytics and activity remain access-filtered projections where they have no independent decision.

Use public contracts for these customer/supplier relationships. Keep business dates and presentation separate. No new shared kernel. Core holds stable technical-neutral contracts only. Shared changes require joint invariant ownership. Composition wires ports without deciding eligibility.

Capture the old responses, add independent examples, switch consumers, remove the Social branch and compare the contract and transaction. Roll back the code as one unit without data conversion. Retire Preference only after all durable choices and readers have an approved successor or are withdrawn. Verify with [PREF-LOCALE-01](../../oracles/preference/interface-locale.md), [command examples](../../../tests/properties/properties-preference.test.ts) and the [handover](../../../src/contexts/responsibility-transfer.md).
