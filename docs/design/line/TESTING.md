# LINE interaction testing

The [creation Oracle](../../oracles/channel/private-creation.md) guards confirmation. Test [concurrent submission, expiry and retries](../../../tests/properties/properties-line-creation.test.ts) and [signed creation with source readback](../../../tests/e2e/e2e-line-management.spec.ts). On device check the confirmation card remains usable after a transient failure.

For private chat, compare a [signed menu traversal and direct input](../../../tests/properties/properties-line-registration-guide.test.ts) before and after unlinking. Check button text, exact routes, delegated commands and group isolation with the [command Oracle](../../oracles/integration/line-command-help.md). Device checks include Flex layout, return buttons and MINI App login.

Start with the [interaction matrix](README.md#matrix). For each affected surface, trace a successful request and a denial or replay through dispatch, source authorization, persistence and delivery. Verify silence and absence of unintended writes separately.

Run `pnpm check:oracles` to check references, then `pnpm exec vitest run --config vitest.oracles.config.ts` for executable laws. Match evidence to the tested boundary. A handler test cannot establish webhook reachability or device behavior. Follow the [integration checklist](../../development/integrations/line/checklist.md) for platform checks.

<a id="五組候選-oracle-與-32-條驗收法則"></a>

## Five potential oracles and 32 acceptance laws

These are proposed acceptance cases. Check the [Oracle catalog](../../oracles/README.md) for executable coverage before claiming a law is enforced.

Follow the [Oracles exploration method](../../development/workflow/codex.md#tanstack-oracles): derive independent expectations from source contracts and compare results, state, receipts and effects before and after handover with identical inputs. Pure functions verify only local decisions; transactions and redelivery use official entry points. Candidate law counts are neither test coverage nor pass rates; actual results require acceptance evidence.

<a id="b--綁定生命週期p0"></a>

### B — Binding lifecycle (P0)

Based on [binding model](../../../src/contexts/communication/domain/channel-group-binding-resource-group.aggregate.ts) and time cases.

- B01 After disablement or departure, delayed events cannot add operations using the original binding.
- B02 Transfer to another Owner invalidates the old pairing.
- B03 Recreation with the same Owner and resource ID invalidates the old ownership generation.
- B04 When a unique target is required, neither zero nor multiple eligible targets may be selected arbitrarily.
- B05 Concurrently bind two eligible resources using the same lookup proof; exactly one succeeds. Reread both bindings and consumption state; retry by loser must still be rejected.
- B06 Lookup age in milliseconds: 0 and 599999 valid; negatives and 600000 or above rejected.

<a id="i--渠道能力與交互p0"></a>

### I — Channel capabilities and interaction (P0)

Based on [capability window](../../../src/contexts/communication/domain/channel-group-binding-active-line-capability.policy.ts) and group acceptance.

- I01 Reject if required capability is missing.
- I02 Event time must reach both binding and capability effectiveness. Test both chronological orders: one millisecond before the later time is rejected; equality passes time check.
- I03 Reject if any of three timestamps is NaN or positive/negative infinity.
- I04 Valid redelivery of the same destination and event ID, including response interruption after success, cannot repeat execution.
- I05 Enabling issue-closed alone grants no check-in-out, and vice versa.
- I06 Retries cannot rewrite committed success decisions. Departure or revocation cannot use those decisions to regain operation or read rights.

<a id="c--對話證據p0"></a>

### C — Conversation evidence (P0)

Based on source and redelivery acceptance.

- C01 Unauthorized text cannot become an eligible source.
- C02 After policy generation changes, old jobs cannot modify or disable new policy.
- C03 After any necessary source is unsent, its original evidence cannot confirm candidates.
- C04 Start inference, then unsend, then write back: stale output cannot revive the source.
- C05 Evidence awaiting parsing cannot bypass candidate review restrictions.
- C06 Text-only authorization cannot imply attachment download or media parsing rights.
- C07 Model restatement or cancellation of candidates cannot overwrite human terminal decisions.

<a id="d--候選決策p0"></a>

### D — Candidate decisions (P0)

Based on [review function](../../../src/contexts/communication/domain/channel-conversation-review-candidates.policy.ts). Fix one candidate and vary policy, revision and evidence independently.

- D01 If policy, version, evidence and permission remain valid, redelivery of the same terminal decision succeeds without a second write.
- D02 If the same qualified reviewer concurrently confirms and rejects the same to-do candidate version, at most one terminal state succeeds and the other conflicts. Reread candidate and Project task; redelivery after confirmation retains only one task, whereas rejection first creates no task. Non-designated policy reviewers cannot alter the decision.
- D03 Older versions cannot override newer versions; reread required.
- D04 Valid edits increment candidate revision and retain pending review. Missing required fields prevent commit.
- D05 Without valid supporting sources, redelivered confirmation cannot return a newly valid confirmation even if previously confirmed.
- D06 An old policy ID cannot modify current candidates.
- D07 Invalid or conflicting requests leave no business writes or success events. Valid human rejection is itself a decision to persist.

<a id="g--摘要與派送p1"></a>

### G — Digests and delivery (P1)

Based on [digest selection](../../../src/contexts/communication/domain/notification-daily-digest-digest-items.service.ts) and [policy and delivery contract](ARCHITECTURE.md).

- G01 Identify scheduled work by policy ID and UTC slot, advancing the cursor atomically. Subscription version separately checks eligibility; a version change must not recreate work for the same slot.
- G02 Cancellation, revocation or lease loss visible at pre-delivery checks blocks unsent work.
- G03 Reread eligible sources before commit and exclude invalid evidence.
- G04 Exclude completed items, including completion time 0. Calendar events are limited to the current day; to-dos and reminders include undated, current-day and overdue items.
- G05 UTC slot identity is fixed; choose day in current policy time zone, defaulting to UTC. Use 2026-12-14T16:00Z to verify Taipei is already on the next day.
- G06 If local processing is interrupted after provider acceptance, retry with the same retry key and fixed request within the valid window; check acceptance identity. Expire according to contract outside the window; no cross-system exactly-once guarantee or recall of accepted content.
