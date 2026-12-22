# Bounded Context 職責移交映射

[Decision identity, authority and evidence](../../docs/architecture/adr/0006-semantic-evidence.md)

## 移交判準與復原

現行決策權查 [Domain Map](domain-map.md)。每筆新移交記錄識別、原因、原主與承接者、事實及不變量、契約及資料鍵、權限、切換條件、驗證、復原方式與狀態。盤點記錄不等於核准切換。

1. **提案**　雙方確認唯一決策者、寫入者、讀者資格、交易邊界和歷史資料責任。未確認前保留原寫入路徑。
2. **切換**　凍結或隔離舊寫入，核對版本及水位，驗證允許、拒絕、重送與跨域失敗。共同交易不得部分成立。
3. **驗收或復原**　以新舊身分重讀，核對權限、完整性和無重複效果。失敗時停止新寫入，對帳並重放差額後再恢復單一來源。保留稽核證據。

## 切換驗收

- 以 [集合清冊](collections.json) 確認資料保管者。跨模組同一交易先讀完授權、版本及歸屬世代，再提交或回滾。刪除帳戶及儲存庫時一併驗證受影響的通知與訂閱。
- [Issue 關係](../../docs/oracles/repository/issue-relations.md) 比對四節點圖的可達性與循環，拒絕跨庫或不可見端點。費用與知識條目各自複核庫資格及固定檔案版次。
- 群組在席與配對由 Channel 驗證。來源持有授權，Notification 選取摘要，Channel 依會話版本分批入列。解除綁定後，舊派送不得因重綁而復活。

## Governance and collaboration

[Decision](../../docs/architecture/adr/0004-governance-collaboration.md). Cut over in source. Preserve IDs, UID keys and transactions. No storage backfill. Revert the consumer and producer changes together on disagreement.

| Decision                                           | Current authority and evidence                                                                                                                                                                                                                        |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identity, Authentication, Credential, Session      | IAM binds trusted identities. Provider and session verification stay at the authentication boundary. Reject stale or mismatched credentials before the use case.                                                                                      |
| Account, Organization, Enterprise, Username        | Organization checks stable identity, namespace claims, creation receipts and root versions. IAM retains external binding and deletion coordination.                                                                                                   |
| Membership, Ownership, Team, Affiliation           | Organization checks direct owner continuity, both affiliation endpoints, team hierarchy and generation. Rejoining cannot restore stale authority.                                                                                                     |
| Authorization, Invitation, Role, Grant, Permission | IAM checks expiry and redemption, computes effective roles. Organization writes roster effects and Repository writes source grants within the redemption transaction. Verify retries and concurrent revocation.                                       |
| Gist                                               | IAM → Gist. Compare library version, visibility, capacity and owner. Delete with profile in one commit. See [publication law](../../tests/oracles/gist/gist-publication.oracle.test.ts).                                                              |
| Repository, Content, Issue, Discussion, Review     | Repository retains source decisions. Content includes announcements. Review owns pull lifecycle. Version control retains branch facts. Insights filters traffic, contribution and pulse at source.                                                    |
| Project, Planning, Scheduling, Tracking, Delivery  | Project retains planned tasks, inclusion, field and view versions and repository links. Repository Actions checks due executions and retry receipts. Delivery records source effects. Neither a saved view nor a schedule grants execution authority. |

## Operations and communication

Current source register. Supersedes earlier proposals and historic names in examples. [ADR-0005](../../docs/architecture/adr/0005-operational-boundaries.md) records alternatives. Compare [operation IDs](../../docs/development/operations.md), per-owner collection manifests and [actual direct consumers](context-mapping.json) at each cutover.

| Former authority    | Current authority                                                  | Decision and transaction                                                                                                                                                                                                                         | Adverse case                                                                                            |
| ------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| Resource.Human      | [Workforce](../../docs/domain/workforce.model.md#model)            | Shift/calendar editions, observations, absence requests, breaks, movements and reviews. Keep the global open pointer and local record in one commit. Repository authorizes each source.                                                          | Competing check-ins, mismatched destination generation, correction by the requester                     |
| Resource.Intangible | [Channel](../../docs/domain/channel.model.md#model)                | Collection policy, evidence, confirmed items, revocation, personal sessions and calendar references. Channel caps inference via reserveDailySpend; the same collection, tuple key, original-day settlement and transaction remain. See ADR-0011. | Recheck policy and revision after inference. Ignore revoked vector hits. Keep uncertain spend reserved. |
| IAM                 | [Channel](../../docs/domain/channel.invariants.md#ports)           | Account pairing, reverse lookup and generation, group bindings and presence. Read identity through trusted registration, never infer a grant from presence.                                                                                      | Duplicate challenge, departure and stale rebind                                                         |
| IAM                 | [Social](../../docs/domain/social.model.md#model)                  | Presentation, status lifetime, directional follow and published sponsor links. Keep settings and deletion in the existing profile transaction.                                                                                                   | Stale or private status, self-follow, full bookmark set, withdrawn publication                          |
| IAM                 | [Recognition](../../docs/domain/recognition.model.md#model)        | Consume committed closure, recheck profile and create first award by recipient and badge.                                                                                                                                                        | Redelivery, lost acknowledgement or missing profile                                                     |
| IAM, Repository     | [Notification](../../docs/domain/notification.invariants.md#ports) | Deadline reminders, versioned read receipts, thread states, Watch rules and subscription records. Recheck access and current generation before marking or delivery.                                                                              | Cancel followed by retry, missing source, stale announcement                                            |
| Resource.Intangible | Notification and Channel                                           | Notification decides the digest window and subscription. Channel commits it within the existing conversation document and policy version.                                                                                                        | A one-version retry is valid only for identical settings. No second writer.                             |
| Repository          | Repository                                                         | Source event, ACL-filtered projections and atomic outbox remain here. Notification computes audience state. Infrastructure executes delivery and retries.                                                                                        | A lost acknowledgement cannot undo a source commit or grant access.                                     |

The manifests track physical root stewardship. Profile and sponsor fields use users/accounts, achievements use a nested document. These do not create new roots. Endpoint sessions, group interaction receipts and transport queues have different lifetimes. Collection names, receipt fingerprints, key formats and transport aliases remain stable. Roll back the source batch and its consumers together. Stop on duplicate writes, lost revocation, weakened rejection or changed history.

### Resource decisions

| Classification | Capacity and availability                                               | Allocation and commitment                                                                  | Use and consumption                                                                  | Evidence                                    |
| -------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ | ------------------------------------------- |
| Financial      | Budget by scope and generation, net of obligations                      | Budget allocation and accepted obligations                                                 | Expense and disbursement with atomic deduction. Points remain an independent ledger. | Request, approval and receipt               |
| Human          | Personnel and available intervals need an authoritative capacity source | Allocation and release remain targets. A project assignment alone cannot reserve a person. | Workforce observations are inputs to review only.                                    | Source interval, correction and review      |
| Information    | Accessible file or knowledge revision                                   | Pin an approved reference under current rights                                             | Referencing bytes need not consume the source. Recheck withdrawal.                   | Immutable revision and reader authorization |
| Intangible     | Authorized daily inference limit minus reserved use                     | Reject an invalid or excessive reservation before inference                                | Preserve the reservation on unknown outcomes. No carry-over.                         | Daily scope and spend document              |
| Physical       | Owned units, custody and remaining quantity                             | Transfer changes custody. Exclusive reservation still requires an approved conflict rule.  | Return reusable units, deduct actual consumables                                     | Inventory identity and movement receipt     |

### Target-only acceptance gates

- Employment requires an effective employer relationship, terms, effective dates and termination authority. A member or assigned person alone proves none of these.
- Workforce retains scheduled and observed intervals, requests, breaks and corrections separately. Work-time recognition requires approved rules for overlap, disputed breaks, waiting and cross-day intervals. No automatic conversion to payable minutes.
- Payroll requires a versioned compensation agreement, approved work facts, units, rate source, rounding, overtime classifications and corrections. Settlement needs a closed-period and reversal policy. Actual payout needs a separately authorized instrument, receipt, reconciliation and duplicate-payment protection. No payroll writer or payment flow is enabled.
- Sponsorship requires an actual commitment, eligibility, fulfillment and withdrawal rules before enabling Sponsor or Benefit. A published URL, bookmark, star, badge or follow supplies none of these rights.

## Private locale

account.profile.setInterfaceLocale retained IAM transport. Social.Profile → Platform.Preference.Localization takes the private value and subject decision. preference.subject-locale → PREF-LOCALE-01 verifies the decision. The users document, transaction, session header and pinned delivery remain unchanged. Compare accepted, rejected, missing and failed writes. The [live session scenario](../../tests/e2e/e2e-preference.spec.ts) supersedes archived browser evidence for the write. Public projection privacy remains a separate check. See [ADR](../../docs/architecture/adr/0007-platform.md).
