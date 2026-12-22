# ADR-0010 · Governance decision and custody boundaries

Accepted. Extends [ADR-0009](0009-decision-trace.md) in the existing six subdomains.

## Context and decision

A provider can verify a credential without knowing whether the account still exists. A roster lookup can return the right version for the wrong account. A document can contain several independently governed facts. Assign authority where the decision can reject an invalid outcome. Keep the originating transition and the consistency window together.

| Question                                                    | Decision                                                                       | Fact and commit                                                                                                                              | Evidence                                                                                   |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| May an authenticated session resume or revoke all sessions? | IAM Identity, session application service                                      | Current profile and verified UID. Provider owns cookie issuance and cutoff.                                                                  | [Session scenarios](../../../tests/properties/properties-gov-identity.test.ts)             |
| Can an invitation still be accepted?                        | IAM Invitation and the source's own grant decision                             | One roster read per account within a query. Reauthorize at redemption. Commit source change and outcome together.                            | [Invitation scenarios](../../../tests/properties/properties-gov-invitation.test.ts)        |
| Which members may appear?                                   | Organization Membership                                                        | Direct roster version, current team, visibility and removal in the same aggregate.                                                           | [ORG-DISCLOSE-01](../../oracles/organization/disclosure.md)                                |
| Which team may supply an address?                           | Organization Username                                                          | Same owner and incarnation on every read, including bulk. Historical aliases must still point at the live target.                            | [ORG-ADDR-01](../../oracles/organization/address-access.md)                                |
| Which destination may receive activity?                     | Notification Subscription                                                      | IAM verifies the binding and retains custody. Channel supplies current endpoint generation. A single transaction checks and updates consent. | [NOTIFY-CONSENT-01](../../oracles/notification/private-delivery.md)                        |
| Is an internal summary public after transfer?               | Repository controls disclosure and resets visibility. IAM supplies role facts. | Re-evaluate with the destination generation.                                                                                                 | [REPO-VIS-05 counterexamples](../../../tests/properties/properties-gov-visibility.test.ts) |

## Alternatives and limits

A global relationship service would mix confirmation, membership and access. A new consent collection would require reconciling two writers. A request-scoped roster lookup preserves the existing transaction and avoids stale cross-request caching. Retain the existing contexts, identifiers, roots, public operations and source-side permissions. No permission is inferred from a route, invitation view, alias or delivery target.

## Migration and exit

Keep the existing Law, checks and IAM ownership for the joint visibility decision. Add the Repository summary predicate as an owner. Transfer only the catalog authority of `visibility.private-disclosure` and `disclose-internal` from `iam/authorization` to `repository/repository`. The comparison accepts the original catalog and trace fingerprint from d5475df for that one direction, requires the new predicate, scenario and calibrations, and checks every other previous reference. Retire this comparison branch when d5475df is no longer a supported baseline. Snapshot tests do not prove transfer persistence.

Before rollout run the contract comparison, transaction races, rejection cases, calibration and mutation checks. On regression stop the affected path and revert wiring and policy together, retaining source keys and receipts. Never restore an outdated grant or consent. Keep operation gaps open until the corresponding behaviors are demonstrated.
