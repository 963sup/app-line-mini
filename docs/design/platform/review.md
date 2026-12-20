<a id="平台審核-mvp企業認證與-line-操作旅程"></a>

# Platform review MVP | Enterprise verification and LINE journey

**P0 selected B, not yet activated.** This document aligns product, engineering and acceptance staff on one journey. Roles, fields, operations, transitions and tests below are candidates; they grant no permissions, publish no APIs and promise no launch. Record business decisions separately in [IAM.Account](../../../src/contexts/governance/iam/CONTEXT.md) and [review notifications (candidate)](../../../src/contexts/governance/iam/CONTEXT.md#平台審核通知候選未啟用), following the [unified governance model](../../../src/contexts/domain-map.md#統一治理模型).

<a id="1-產品目的與邊界"></a>

## 1. Product purpose and boundaries

Applicants need to know which data revision was accepted, what is missing and the next step. Reviewers need to recover every case they may handle and demonstrate the evidence behind each decision. The platform must retain only one valid result despite redelivery, revocation, competing reviewers and lost messages. The minimum verification unit is one enterprise's complete journey from submission to both parties rereading the same outcome.

<a id="先試-line-人工審核"></a>

### Try manual LINE review first

**Development channel is wired.** Two test accounts can operate synthetic cases via [LINE manual review pilot](../../development/integrations/line/README.md#line-人工審核試點). YES passes; NO indicates name mismatch. Both parties can send the literal private message "查詢進度" (query progress). [Integration acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-review.test.ts) covers Webhook handler, Firestore transactions and Worker. Pending official eligibility and evidence policies below still govern real enterprises.

Run `pnpm dev:line-review` and open the local URL printed in the terminal. Left and right simulate the two people's LINE direct messages. Follow the diagram; stopping the process clears data.

The [pilot page](../../../scripts/dev/dev-line-review.tool.ts) uses a [local synthetic journey](../../../mocks/line/line-review-trial.mock.ts) to verify signatures, Account state transitions and local Messaging API push. Buttons carry only choice and case ID; forwarding grants no access. Two fixed test identities share a process without real registry lookup, production IAM, persistence or delivery recovery. YES only records a passed test revision check; "申請開通" (apply for activation) changes no account or service permissions. Production chat decisions remain inactive.

For a manual check, submit a synthetic case and compare both views after the reviewer decides. Retry the original action and verify the accepted revision stays unchanged. Signature rejection, role isolation, concurrent decisions and recipient checks still require executable evidence. [Contract cases (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/contract/line-review.test.ts) prove only the local flow, not production Webhook routing or real-device acceptance.

Scores in the diagram are UX assumptions for locating friction after rejection, not collected user ratings.

<a id="diagram-01"></a>

```mermaid
journey
    title LINE review simulation
    section Name mismatch
    Apply for activation: 3: Applicant
    Check case ID, vote NO: 3: Reviewer
    View reason: 2: Applicant
    section New case
    Submit again: 3: Applicant
    Vote YES: 4: Reviewer
    Verify approval: 5: Applicant
```

<a id="現行基線"></a>

### Current baseline

- The [creation use case](../../../src/contexts/governance/application/organization-ownership.service.ts) checks governance eligibility, creation conditions and organization version on Enterprise creation for a specified organization. [Existing Operation inventory](../../development/operations.md) includes `account.enterprise.create` and `account.sponsorPage.publish`; this proposal changes neither.
- [Finance review](../../../src/contexts/operations/resource/domain/financial/ports.md) has its own receipt, eligibility and transaction rules. Its [approval page](../../../src/app/pages/resource/financial/resource-finance-approvals.route.tsx) is a navigation reference. Neither supplies platform review permissions.
- [Global resource views](../collaboration/global-resource-views.md) includes reviews in Notifications. Reuse existing MINI App and notification entry; first version adds no separate admin site, generic case collection or workflow engine.

<a id="已選範圍與替代方案"></a>

### Selected scope and alternatives

| Product option                                  | Sole approval effect                                                              | Activation conditions                                                                                                                                    |
| ----------------------------------------------- | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A Pre-creation review                           | Create enterprise and required governance relationships                           | Address original HTTP, RPC, UI and callers individually; approve compatibility or cutover. Applications must not gain production permissions prematurely |
| B Existing enterprise verification (this pilot) | Show the verified revision's result on an authorization-protected enterprise page | Product defines verifiable claim, evidence and criteria. Existing enterprise creation remains available                                                  |
| C Specific capability application               | Grant one named capability only                                                   | Capability source defines authorization at use, expiry and revocation; cannot infer from B                                                               |

If the objective is restricting creation or publication, B cannot achieve that; return to A or C and redefine source rules. Pilot has no public badge, automatic additional eligibility or AI decisions. Extract shared UI only after proving a second scenario. Reevaluate a new Context if assignment, decision and appeal have independent lifecycles.

<a id="p0-政策決策表"></a>

### P0 policy decision table

**B's product scope is approved.** Enterprise is established through existing flow before applying for verification. Approval records only the result of checking a particular version and grants no platform capability. Taiwan is selected as first market. See P0.4 for 02–04; other policy decisions remain individually pending. Selecting B does not consent to collecting real data or grant reviewer authority.

First verify one question: can another qualified reviewer reproduce the decision using the same data and stop using old conclusions after changes? If no one needs the verification result, stop expansion and establish what decision users need it for.

| ID/decision owner                               | Policy to approve                | Options                                                             | Recommendation and rationale                                                                                                                                                                                                                                             |
| ----------------------------------------------- | -------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 01 Product (selected)                           | Approval effect                  | A create/B verify/C authorize                                       | B. Existing creation, affiliation, publishing, fees and resource read permissions remain unchanged                                                                                                                                                                       |
| 02 Product                                      | Verification claim               | Registration match/representation authority/beneficial control      | Verify only link between enterprise name and specified registration identifier. Display "Registration data verified" with date; shared name or public information cannot establish representation authority                                                              |
| 03 Product, Operations                          | Source and criteria              | Self-declared/designated registry/uploaded documents                | Taiwan pilot uses Ministry of Economic Affairs business registration data. Approve source, fields, normalization and criteria revision before intake. Approve only unique identifier and matching name; leave source outages pending, not rejected                       |
| 04 Data owner                                   | Minimum evidence                 | Full document/necessary fields and source reference                 | Enterprise ID, reviewed name, jurisdiction and registration identifier, source reference, lookup time, comparison result and criteria revision. No ID documents, proxy documents or attachments in v1 to limit retention burden                                          |
| 05 Product, Account                             | Submission and handover          | Self/active Owner/any member                                        | Current active Owner only. After handover new Owner takes over; original submitter remains attributed in history but loses access on revocation                                                                                                                          |
| 06 Operations, IAM                              | Who may review                   | Global administrator/time-limited category delegation/two approvals | Designated operations grantor delegates to named UID for limited time, one reviewer per case, no self-grants. First approve grantor, scope, expiry and emergency revocation; deny by default absent configuration                                                        |
| 07 Operations                                   | Recusal and staffing gaps        | Self-review allowed/exclude related parties/mandatory dual review   | Exclude case submitter and current Owner. Pending if no independent reviewer; Operations delegates another rather than relaxing eligibility due to queues                                                                                                                |
| 08 Product                                      | Who can see results              | Public badge/all members/Owner and qualified reviewer               | Only the latter, on demand; no public display, search indexing or disclosure of reviewer private information. First validate usefulness of internal result                                                                                                               |
| 09 Product                                      | Correction and closure           | Reject and new case/supplement same case                            | Prefer reject with specific reason and corrected new case. One submission per case avoids multiple revisions and supplement cursor; adopt same-case supplement only if reentry becomes frequent                                                                          |
| 10 Account                                      | Duplicate applications and races | Parallel cases/single case                                          | One pending case per enterprise generation. Do not resubmit same reviewed revision after approval. Use case ID, expected state, transaction and intent receipt for deduplication; no scheduling lock                                                                     |
| 11 Product, Account                             | Validity scope                   | Permanent/version-limited/periodic re-verification                  | Indicates that version matched at lookup time only. Reviewed field, evidence or criteria change invalidates; reverting values still creates a new version. Owner/Team changes only recalculate eligibility, avoiding irrelevant re-review                                |
| 12 Account, Operations                          | Pending changes and deletion     | Automatic reuse/withdraw and resubmit/freeze deletion               | Old revision cannot approve; withdraw and submit new case. Define pending termination, cessation of disclosure and retention before deletion; old case must not match recreated enterprise. Keep current deletion behavior without real cases until policy decided       |
| 13 Operations                                   | Misjudgment, revocation, appeal  | Rewrite history/append correction/dedicated appeal system           | Another qualified reviewer reassesses, appends reason for revocation, stops displaying valid result and preserves old decision. Start with controlled manual intake; no trial operation before revocation effectiveness is verified                                      |
| 14 Data owner                                   | Retention and purge              | Long-term/separate expirations/synthetic only                       | P0 synthetic only; retain no business records after tests. Before real intake approve expiration, purge responsibility and exceptions for evidence, decisions, intent receipts and delivery records separately. Receipts cover retry window                              |
| 15 Product, review notifications (candidate)    | Entry and notification           | In-app query/LINE prompt/chat decision                              | First build shared enterprise-page and review-list detail view usable independently in-app. Later add preference-based 1:1 LINE prompts with locator links only; forwarding grants no access                                                                             |
| 16 Operations, review notifications (candidate) | Delivery recovery                | Manual redelivery/bounded retries/unlimited retries                 | Recommend up to two extra attempts after first failure, retryable errors only, same identity within window. Stop permanent failures, reconcile unknown results first, hand over to humans above limit. Revalidate version and recipient eligibility before send          |
| 17 Product, Operations                          | Pilot and stop                   | Full rollout immediately/controlled pilot                           | Start with one enterprise and independent reviewer; verify success and rejection paths. Approve service deadline and observation period before launch. Unauthorized access, wrong-version approval or duplicate effects immediately disable affected entry and reconcile |

<a id="p04-台灣首發市場"></a>

### P0.4 Taiwan first market

**B and Taiwan market selected.** The following product standards are proposed for approval. Initially limit to domestic Taiwanese limited companies and head offices of companies limited by shares; sole proprietorships, branches, foreign companies and special proxy cases require separate decisions. This is a pilot trade-off. No authorization yet to collect real evidence, activate external services or act for enterprises otherwise.

| Item               | Proposed approval                                                                                                                                                                                                                                                                                                                 | Cannot infer                                                                                                                                                           |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TW-02 Claim        | Separately display "Registration data verified (date)" and "Company authorized this application (case)". If second evidence is absent, show "Authorization unverified"                                                                                                                                                            | Registration match does not establish account belongs to company. One-case authorization is not legal representation, contracting, payment or ongoing management power |
| TW-03 Evidence     | Manual pilot uses Ministry of Economic Affairs public business registration data. For automation, prioritize Company Basic Registration Data Application 3. Authorization requires explicit confirmation of this case by independently verified authorized representative or separate verification of company's digital signature | Not found, source abnormality, unidentified authorizer or conflicting data cannot approve. Source outage remains pending                                               |
| TW-04 Minimum data | Applicant adds only eight-digit unified business number as string, preserving leading zeros. Reuse login UID, Enterprise ID, case ID and company name; Taiwan fixed. Confirm official full registered name before submission                                                                                                      | Name from same query merely confirms target, not a second independent source. No responsible person's name, national ID, address or mobile number                      |

<a id="最少操作與判斷"></a>

#### Minimum actions and decisions

1. Active Owner enters unified business number on existing enterprise page. In automated flow, server queries official full registered name, current status and shows current purpose; applicant confirms once. For purely manual pilot, confirm existing name and number first; reviewer checks public registry and returns for reconciliation only on discrepancy.
2. Accept only one unique eligible company with same number, approved establishment and no contrary status. Trim names only; retain Taiwanese character variants (台/臺), punctuation and company type. Separate brand name and registered name without overwriting enterprise display name. Differences, missing fields, suspended business or unclear status require manual confirmation. Dissolution, revocation or abolition fail active company criteria. Lookup date and registration status do not establish real-time operational capability.
3. Stop if registration lookup suffices. For application authority, reviewer obtains verified company representative contact from existing trusted correspondence. Recheck identity and current representative authority, then use independent channel for a one-time case code and explicit consent for the specified account to perform this verification. Show company, purpose, account pairing code and expiry to establish who receives authorization; do not transmit internal UID. Rejection, timeout, withdrawal or unresolved impersonation fails. Switchboard, applicant-provided contact or LINE forwarding alone cannot complete this step.
4. For unfamiliar enterprises without trusted starting point, retain authorization unverified. If business genuinely depends on authorization, require company signature using primary Ministry of Economic Affairs Business Certificate card over case, company business number, account binding value, purpose, unique challenge and expiry. Verify signature, chain, validity and revocation, company identity and unused challenge; supplementary cards require separate proof of applicable authority. Login alone or certificate screenshot is insufficient. This supports specific company authorization of an account but does not identify actual cardholder.
5. If product must claim "the applicant is the legal representative", separately verify natural person's real identity and bind login account; check authority using trusted evidence uniquely linking to current representative. Identical public names, successful real-name verification or company card possession alone do not suffice. Proxy applications trace authorizer's source of authority, scope, term and revocation. Keep unverified without unique linkage; seek professional verification if necessary.

<a id="成本與風險"></a>

#### Costs and risks

The following manual costs assume TWD 600/hour and estimate actual handling minutes, not government quotes. Waiting, exceptional re-review, implementation, maintenance and third-party service fees are excluded.

| Approach                                                                    | Cost assumption                                                              | Main risks and adoption timing                                                                                                         |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Manual public registry lookup                                               | 2–4 minutes/case; TWD 20–40                                                  | Transcription and timing errors; suitable for small-volume start                                                                       |
| Ministry of Economic Affairs data API                                       | Free data; development and maintenance additional                            | No real-time guarantee; complete usage notice per official guidance. Measure manual volume before integration                          |
| Corporate email code, mailed code to registered address or small remittance | Additional email, postage or payment fees                                    | Supports channel control only; could be shared mailbox, mail receiver or finance staff; not authorization gate                         |
| Independent trusted representative confirmation                             | Additional 5–10 minutes; TWD 50–100                                          | Only for pilot with trusted contact chain; guard against misidentification, expiry and social engineering                              |
| Authorization letter and independent verification                           | Additional 10–20 minutes; TWD 100–200                                        | Scans can be forged; verify issuance authority, validity and scope, increasing sensitive-data responsibility                           |
| Business Certificate signature                                              | TWD 420 issuance fee per primary, supplementary or non-IC card, not per case | Existing holders avoid application; confirm private integration eligibility, signing/verification tools, devices and actual fees first |
| Natural-person identity and authority verification                          | Provider quotes and manual exception costs TBD                               | For high-risk uses requiring personal identity, not merely matching names                                                              |

<a id="證據與最小實作邊界"></a>

#### Evidence and minimal implementation boundary

- Persist business number, reviewed registered name, current status, source reference, lookup time and rule revision in existing Account case. Do not fetch responsible-person fields when checking registration only. No need to copy entire official response, ID documents, private keys, PIN or call recordings.
- Only when authorization is required, attach purpose bound to case and UID, verification method, evidence of authorizer authority, confirmation time, expiry, reviewer and controlled evidence reference. The original consent must be rereadable for reconciliation; Boolean, hash or reviewer statement alone is insufficient. Approve personal data collection basis, notice, read rights and retention before collecting actual evidence.
- Do not add a generic verification state machine. Current P0 approved means only registration data of that revision matched. Decide authorization from independent evidence at use time; never infer from approved. No reuse across UID, enterprise, case or purpose. Revocation, timeout or revision change immediately stops reliance. LINE only links to authenticated details, no identity documents or approvals in chat.
- Acceptance covers misuse of another company's public business number, person with same name, renamed enterprise, source outage, proxy exceeding authority, consent-code replay, account change and revocation after authorization. First three do not grant authorization; outage remains pending; last four reject old authorization. Current pure tests do not verify government data, real identity or signatures.

<a id="官方查核來源"></a>

#### Official verification references

- [Public business registration data](https://findbiz.nat.gov.tw/), [Application 3 company name and status](https://data.gov.tw/dataset/22198), [Application 1 responsible-person field](https://data.gov.tw/dataset/22197), [API usage guide](https://data.gcis.nat.gov.tw/resources/swagger/). Data catalog lists free access and irregular updates.
- [Business Certificate primary and supplementary cards](https://moeaca.nat.gov.tw/quick_reference/intro_2), [Supplementary card authorization](https://moeaca.nat.gov.tw/attachedCard/attachedCard_1.html), [Certificate fees](https://moeaca.nat.gov.tw/qa/qa_8.html).
- [Company Act](https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=J0080001) Articles 108 and 208, [Civil Code](https://law.moj.gov.tw/LawClass/LawAll.aspx?PCODE=B0000001) Articles 103 and 167, and [Personal Data Protection Act](https://law.moj.gov.tw/LawClass/LawAll.aspx?PCode=I0050021) Articles 5, 8 and 19. Actual representation and agency qualification depends on company type and specific action.

<a id="最小驗證與後續範圍"></a>

### Minimum verification and subsequent scope

**P0 verifiable portion**: [Account pure transitions](../../../src/contexts/governance/domain/organization-account-verification.model.ts) and [synthetic cases (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/domain/enterprise/verification.test.ts). Owner submits → pending → independent reviewer approves or rejects with reason; active Owner may withdraw. On reread, only approved with matching enterprise, generation and reviewed revision applies. Correct other terminal outcomes by submitting new case. One submission per case; terminal state cannot be overwritten.

Tests inject eligibility and version; no actual delegation, registration lookup or persistence. Existing Enterprise governance version cannot double as reviewed revision. Before wiring, Account establishes reliable enterprise generation and reviewed revision source; IAM supplies current eligibility. Clients cannot declare these themselves. P1 first completes authorization and revocation. P2 checks latest case, stores decision and receipt in same source transaction, rereads via official operation, then adds UI. Do not create delivery work before an independent notification consumer exists.

**Order of applicability.** Sections 2–7 are full candidate design. With item 09's simplified flow, v1 uses only submit, approve, reject and pending withdraw. Section 3 step 6 becomes a new case submission; same-case revision, changesRequested and related transitions in Section 4 are deferred; V03/V08 verify old/new case isolation instead. Verify Section 5 and V09–V11 only upon corresponding channel activation. P0 pass does not establish V01–V12 or production availability.

<a id="2-治理層級與責任"></a>

## 2. Governance levels and responsibilities

Assess platform delegation, enterprise governance, case eligibility and channel identity separately. Platform review permissions do not inherit downward across Enterprise, Organization, Team, Repository or Project.

| Level           | Decision owner                                                                         | Visible data and permitted operations                                                     | Exclusions                                                                                               |
| --------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Platform policy | Product and appointed Operations grantor                                               | Approve criteria revision, review scope, delegation and revocation; retain change history | Policy management does not include case read permission                                                  |
| Enterprise      | Account verifies current active Owner                                                  | Submit and view own enterprise cases, supplement and withdraw according to rules below    | Selecting enterprise, ordinary membership or team affiliation is insufficient for submission             |
| Case            | IAM assesses delegation; Account decides case eligibility                              | Qualified reviewer lists cases, reads evidence and decides within granted scope           | Recuse applicant, any previous submitter and current enterprise Owners; no other enterprise private data |
| Channel         | Account resolves trusted Principal; review notifications (candidate) select recipients | Valid Session enters MINI App; LINE only prompts                                          | Forwarding, knowledge of case ID, old card or notification receipt grants no access                      |

Candidate delegations are created by appointed Operations grantor via controlled procedure, recording UID, category, scope, actions, start/end, grantor and revocation revision. No self-grant. If no qualified reviewer, remain pending and have Operations address delegation gaps, disclosing only authorized operational information. Deny when disabled or unverifiable.

<a id="3-完整操作旅程"></a>

## 3. Complete operational journey

| Step         | Operation and view                                                                                                                        | Success feedback and failure recovery                                                                                                                   |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 Enter      | Enterprise settings → Enterprise verification. Show current result, criteria and latest progress                                          | No application data for inactive Owners. Resume existing active case directly                                                                           |
| 2 Submit     | Confirm enterprise, version, required evidence and use scope; preview before submission                                                   | Show case number, submission time and pending state. Indicate missing fields individually; disable button in flight; on timeout query same intent first |
| 3 Find case  | Platform review list and Notifications card open same detail. Pending ordered by submission time and stable ID, with cursor pagination    | Count only personally actionable cases. Distinguish empty, load failure and ineligible; clear old data on identity switch                               |
| 4 Review     | Show submitted version, criteria, required evidence and differences across supplements. Recheck source permission when opening attachment | Prevent approval on expired evidence or changed data; prompt reread or request supplement                                                               |
| 5 Decide     | Show target and revision again before approval. Enter rejection reason; for supplement specify missing items and next action              | Reread case and pending count on success. On race conflict show changed state; never auto-reapprove                                                     |
| 6 Supplement | Active Owner enters from enterprise page, retains prior revision, completes items and reconfirms or withdraws                             | New revision queues pending again; old pages and notifications cannot decide it                                                                         |
| 7 Close      | Enterprise page shows outcome, applicable revision, time and external-facing reason; reviewer reads decision from authorized history      | Rejection or withdrawal permits new case. Revocation immediately stops disclosure; in-app retrieval remains available if external notifications fail    |

Mobile uses single-column flow; desktop uses same operations. Show state in text, return error focus to corresponding field and support keyboard and cancellation in confirmations. Applicants cannot see internal delegation data, private identity or internal notes.

<a id="4-account-候選-domain-model"></a>

## 4. Account candidate domain model

| Concept                           | Minimum facts                                                                                                                                       | Consistency boundary                                                                                                               |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| EnterpriseVerificationApplication | applicationId, enterpriseId, resource generation, applicantUid, status, version, revision, createdAt, updatedAt                                     | Case ID never reused. At most one active case per enterprise generation/category; first submission and reservation commit together |
| Submission                        | applicationId, revision, submittedBy, submittedAt, criteria revision, reviewed field snapshot and source version, fixed evidence revision reference | Immutable after submission. File source owns evidence; collect no real data until fields and retention approved                    |
| DecisionRecord                    | occurrenceId, case and revision, prior and next state, actorUid, time, reason, channel, criteria revision                                           | Append one record per legal transition, ordered by case version. Trim history by audience; do not reconstruct from LINE messages   |
| VerificationResult                | enterpriseId, generation, applicationId, approved revision, reviewed data version, criteria revision, approval time                                 | Applies only to still-matching enterprise and data revision. Enterprise page reads source, separately from historical approvals    |
| CommandReceipt                    | actorUid, action, intentId, target, input fingerprint, result reference                                                                             | Submission targets enterprise, others target case. Reauthorize read before replay; retention and expired reconciliation follow P0  |
| PendingDelivery                   | occurrenceId, named consumer, delivery progress                                                                                                     | Necessary pending facts commit with source transaction; channel retry does not repeat decisions                                    |

Case version prevents concurrent overwrite; revision identifies submitted content; enterprise generation prevents old references matching new resource. Owner roster version only revalidates eligibility. Changing Owner alone should not rewrite submitted data. New active Owner may resume enterprise case; former submitter loses case read/write rights when disqualified, with original attribution in controlled history.

<a id="狀態機與操作"></a>

### State machine and operations

<a id="diagram-02"></a>

```mermaid
stateDiagram-v2
    [*] --> pending: submit / No active case or valid result for this version — lock revision 1 and queue it
    pending --> changesRequested: requestChanges / Reviewer explains missing items — record gaps and exit pending state
    changesRequested --> pending: resubmit / Owner addresses each gap and checks current criteria — increment revision and lock evidence
    pending --> approved: approve / Reviewer revalidates data, criteria and evidence — write version-limited result and release restriction
    pending --> rejected: reject / Reviewer enters external-facing reason — persist reason and release restriction
    pending --> withdrawn: withdraw / Owner confirms withdrawal — release restriction
    changesRequested --> withdrawn: Owner confirms withdrawal — release restriction
```

Candidate Operation ID is `account.enterpriseVerification.<verb>`. Owner must be active and reviewer eligible. Success returns case ID, state, revision and version; effects in diagram commit together. Diagram includes deferred same-case supplements; simplified flow uses P0 item 09 subset.

Terminal states have no subsequent transitions. When reviewed data changes, old approval leaves current results, retains decision and permits new case. Updating criteria prevents approval under old revision; supplement and resubmit. Transitional periods, revocation, appeal and handling cases/evidence on enterprise deletion require decisions before pilot. Current deletion contract remains unchanged.

<a id="讀寫與失敗契約"></a>

### Read, write and failure contracts

- Reads use `listForEnterprise`, `listPending` and `read`. First filters by current enterprise eligibility; latter two separately filter by case audience. Authorize summary, count, details, evidence and history independently. Unauthorized queries disclose no case existence.
- Commands obtain Actor server-side with intentId, target and necessary input. Existing cases also carry expectedVersion and revision. In transaction read current enterprise, eligibility, conflicts of interest, case and required sources; validate transition then jointly commit case, history, required result, receipt and pending facts. Strongly consistent cross-domain reads use named Port and same TransactionScope.
- Identical intent and fingerprint return readable receipt without repeating effects. Reject identical identity with different content. New intent with old version returns conflict and requires reread. Ineligible, invalid input and illegal transition leave no business write or success event. Reconcile original intent first for uncertain outcome; do not blindly recreate past retention.
- Only one commit succeeds in simultaneous approve/reject or withdraw/approve races. Revocation committed first blocks later decisions. Any required write failure rolls back all; external push occurs outside transaction.

<a id="5-line-與站內通知"></a>

## 5. LINE and in-app notifications

V1 uses one-to-one prompts with URI Action. [LINE action documentation](https://developers.line.biz/en/docs/messaging-api/actions/) explains different URI and Postback entry points. [Current Webhook](../../../src/bootstrap/operations/line-messaging/line-messaging-line-webhook.server.ts) and [delivery mechanism](../../../src/infrastructure/persistence/messaging/messaging-line-outbox.server.ts) are integration references only. Individual review push recipient eligibility, message type and device reachability require separate verification.

| Candidate source event | Recipient                                            | Minimum LINE copy and action                                  | Expiry handling                                              |
| ---------------------- | ---------------------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------ |
| Submitted, Resubmitted | Currently qualified, conflict-free reviewer          | "New pending review case" → View case/pending list            | Stop old prompt after revision change, withdrawal or closure |
| ChangesRequested       | Enterprise Owner currently able to handle case       | "More application information required" → View missing fields | Stop old prompt after resubmission                           |
| Approved, Rejected     | Enterprise Owner currently authorized to read result | "Application outcome available" → View result                 | Display currently readable historical result only            |
| Withdrawn              | Reread enterprise page and pending list              | No additional push in v1                                      | Cancel unsent pending prompts                                |

1. Review notifications (candidate) select recipients by event and current eligibility. Personal push also checks active LINE binding, channel availability and preferences. Groups receive no cases. Retain in-app queries if unbound, blocked or no consent.
2. Flex cards and alternative text contain no enterprise name, identity documents, reasons, token or direct attachment URL. Links include only non-authorizing locators and restrict return destinations. Reauthorize against current Session after login; opening link writes no data.
3. Closed cases show readable result; stale revision redirects to latest readable progress and requires reconfirmation. Forwarding, wrong account, revocation or removed data produces generic unavailable prompt and safe return entry.
4. Deduplicate by event, recipient and channel. Revalidate eligibility, revision and binding generation before sending. Bounded backoff for temporary failures, stop permanent failures, reconcile unknown using same delivery identity. Exceeded limit enters Operations backlog. Record platform acceptance, failure and unknown without inferring read. Revocation cannot erase sent cards, so continue minimizing copy.
5. If quick review is needed later, separately verify [Webhook signature](https://developers.line.biz/en/docs/messaging-api/receiving-messages/), 1:1 source, UID mapping, short-lived intent binding to case version, replay and confirmation steps, then invoke same source command. V1 accepts no in-chat decisions.

<a id="6-實作位置與-roadmap"></a>

## 6. Implementation locations and roadmap

Planned locations follow; new paths and Operations are not registered yet. Follow [architecture matrix](../../development/architecture.md), [source index](../../../src/contexts/README.md) and directory instructions.

| Phase                     | Owners and locations                                                                                                                                                                                    | Completion and evidence                                                                                                                                                                                             |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P0 Policy                 | Product, Operations, data owner and three source charters                                                                                                                                               | B selected; record criteria, fields, applicant handover, delegation/recusal, changes/deletion, appeals, retention/purge, notification audience and retry limits. Synthetic design only until decided                |
| P1 Authorization          | Named Ports of [IAM](../../../src/contexts/governance/iam) and [Account](../../../src/contexts/governance/iam)                                                                                                              | Establish delegation source, invalidation and transactional revalidation; deny ineligible by default. Pass V01/V02                                                                                                  |
| P2 First vertical slice   | Account domain, application and contracts with [Persistence](../../../src/infrastructure/persistence/iam/), [Bootstrap](../../../src/bootstrap/) and [Server Functions](../../../src/routes/functions/) | Wire submission, list, decision and reread first, then additional transitions. Update model, language, Ports, collections and indexes, cross-context mapping, Operation inventory and tests together. Pass V03–V07  |
| P3 User interface         | [Features](../../../src/app/features/), [Pages](../../../src/app/pages/) and [Notifications](../../../src/app/pages/notification/)                                                                      | Enterprise settings, review list, details and history share source operations. Pass V08; complete flow with external notifications off                                                                              |
| P4 Messaging              | [Review notifications (candidate)](../../../src/contexts/governance/iam/CONTEXT.md#平台審核通知候選未啟用), [LINE](../../../src/infrastructure/integrations/line/) and Bootstrap                                   | Wire named events, in-app prompts and individual LINE; simulate before real-device verification. Pass V09–V11                                                                                                       |
| P5 Controlled pilot       | Product, Engineering and Operations                                                                                                                                                                     | Rerun affected cases and V12, record version, outcome, risks and disablement drill. Individual push remains off until verified                                                                                      |
| P6 Evidence-led expansion | Corresponding sources and interfaces                                                                                                                                                                    | Test quick review only if timing proves costly context switching; add search, filters or independent back office only if backlog stems from discovery. A second case type follows same source governance principles |

P1 depends on P0, P2 on P1. P3 and P4 may develop independently after P2 contracts stabilize. Before opening, confirm independent disablement of new submissions and LINE delivery. Retain authorized queries and existing case handling after disablement; freeze decisions and reconcile when necessary. Revalidate backlog before restoring; do not batch-send expired notifications.

<a id="7-驗收標準"></a>

## 7. Acceptance criteria

The following concerns future functional acceptance; document inspection is not a substitute. Isolated data includes two enterprises, active Owner, another Owner, ordinary member, two independent reviewers and ineligible person. Execute each case via official entry point, reread business source and inspect applicable history, receipt and pending-delivery result.

| ID  | Scenario and action                                                                                                           | Observable pass condition                                                                                                                          | Governance    |
| --- | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| V01 | Ordinary member, another enterprise Owner and summary-only reader query cases by list, count, direct URL and command          | No unauthorized data, attachments or successful writes; eligible control group can read                                                            | RG-02–04      |
| V02 | Submitter is reviewer, Owner changes after submission, delegation revoked during review                                       | Self-review rejected; former Owner cannot read, new Owner can resume; decision fails if revocation commits first                                   | RG-03, 06     |
| V03 | Concurrent submissions of two cases in same enterprise/category, followed by supplement and resubmit                          | Only one active case; original data traceable and only new revision approvable                                                                     | RG-01, 05, 06 |
| V04 | Test legal transitions individually, missing reason/evidence, redeciding terminal state and withdrawal                        | One history record per legal action; illegal action changes no version, result or pending-delivery facts                                           | RG-05, 08     |
| V05 | Concurrent approval/rejection, then competing approval/withdrawal                                                             | Exactly one transition per pair; other actor rereads unique result                                                                                 | RG-06         |
| V06 | Redeliver after successful response lost, change content under same key, then revoke and reread                               | Same intent no duplicate effect; changed intent rejected; revoked person receives no old result                                                    | RG-07         |
| V07 | Simulate history or required pending write failure; also change reviewed data version and resource generation                 | Full rollback on fault; old version cannot approve or appear currently valid; old case cannot target new enterprise                                | RG-01, 08     |
| V08 | Two accounts complete submission, supplement and approval on mobile and desktop, then test rejection and withdrawal           | Consistent list, enterprise page and history; recover without notification; no residual data on account switch; keyboard completion                | RG-03, 05     |
| V09 | Simulate duplicate events, delays, channel timeouts, permanent failure and retry exhaustion                                   | No duplicate business effects; invalid prompts stop; retry traceable; source decision retained                                                     | RG-07, 08     |
| V10 | Revoke, unbind or rebind before sending; forward sent card and open stale revision                                            | No misdelivery to new recipient, no group disclosure, unauthorized cannot read or decide                                                           | RG-03, 04     |
| V11 | Authorized test channel receives on real device, cold-login and return navigation, in-app query after rejection               | Separately record platform acceptance, device observation, correct case, identity revalidation and fallback. Simulation success is not device pass | RG-03, 07     |
| V12 | Regress enterprise creation, organization governance, sponsor page and Finance approval; rehearse disablement and restoration | B preserves contracts and adds no privileges; pending cases recoverable, closed cases not reexecuted                                               | RG-02, 05, 08 |

Use [current checks](../../development/workflow/pnpm.md) and exercise the contract cases above in isolation. Record baseline SHA, identity types, entry points, expected and observed outcomes, gaps and de-identified evidence. Update the inventory only for activated Operations.

Monitor pilot using weekly submissions, longest pending time, median/P95 submission-to-first decision, share requiring supplement, and individual push failure and unknown proportions. Count cases and deliveries separately; retries do not recount cases. Operations defines service objectives, observation period and stop thresholds first. On unauthorized access, duplicate effects or inconsistent outcomes, stop affected entry and reconcile.
