<a id="playwright-驗收"></a>

# Browser verification

Run `pnpm test:e2e` after [workspace setup](../workflow/environment.md) and `pnpm exec playwright install chromium --only-shell`. Use a clean shell without a running Emulator suite or LINE simulator. The command compiles messages, starts fresh Auth, Firestore and Storage emulators for demo-app-line-mini, seeds two synthetic identities, and starts Playwright. The test server runs Vite in firebase-local mode on 127.0.0.1:15873 with its own LINE simulator. Port conflicts stop the run. A single worker serializes scenarios. The registration helper provisions new users via signed messages. Seeded actors share only the isolated demo project.

## Identity and access

The browser selects an identity through the [LIFF mock](../integrations/line/liff/mock/README.md). The LINE adapter verifies the token through the simulator. IAM owns the resulting identity and session. The browser can observe the account but cannot grant access. Keep the real application, HTTP handlers, session cookies and Firebase adapters in the path. Never inject trusted actors or replay captured tokens.

| Transition               | Evidence                                                                                     | Regression caught                          |
| ------------------------ | -------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Guest → developer        | Select the synthetic developer on /home, observe token exchange and inspect the account menu | A login redirect without a usable identity |
| Reload                   | Reopen the menu and check the same name                                                      | Identity lost across navigation            |
| [Private language](../../../tests/e2e/preference.spec.ts) → reload | Fresh account starts without a preference. Session resumes with the saved language, denies a stale subject and supports replacement. | A successful write may never reach the resumed session. |
| Sign out → reload        | Session deletion succeeds, resume returns no user ID, account menu stays absent              | Stale session restored                     |
| Explicit sign-in → owner | Same tab shows only the second identity in the menu                                          | Stale actor presented after a switch       |
| Foreign origin → resume  | HTTP 403 without a new cookie                                                                | Session negotiation allowed across origins |

Use the screenshot under `test-results/` to inspect the second account. Failed cases retain a screenshot and trace. Treat traces as sensitive even with synthetic identities. Restrict access and retention. Inspect a failing trace with `pnpm exec playwright show-trace <trace.zip>`. A visible account proves no resource entitlement.

## LINE private registration

The [registration tests](../../../tests/e2e/line-registration.spec.ts) exercise the HTTP route and IAM through the same local stack. The adapter follows [LINE signature verification](https://developers.line.biz/en/docs/messaging-api/verify-webhook-signature/). Send bytes to preserve even malformed JSON. A signed empty event list succeeds. The application rejects modified bytes with 403 and signed malformed JSON with 400.

A fresh scoped LINE subject sends three signed private messages (start, display name, username). The browser selects that subject through LIFF Mock. Check the registered display name and server session UID. Replay the final event with the same webhookEventId and redelivery flag, then sign in again from a fresh browser context. The account must retain both its name and UID. Inspect registered-account.png in the test output.

Registration runs inline. The simulator rejects reuse of a consumed reply token, so a duplicate reply can log a warning while the event is acknowledged. This checks identity continuity only. It does not count outbound replies, prove that no orphan records exist, or exercise the asynchronous Worker.

## Regression matrix

Run the full suite in a fresh Emulator process. Keep worker state isolated from other tasks. For one spec, run `pnpm i18n:compile` followed by `pnpm firebase:exec "pnpm dev:seed && pnpm exec playwright test repository.spec.ts"`. The server and the browser use only loopback test services.

The columns enumerate the operations exercised. A dash means this suite makes no claim for that operation. Business rules belong to the source context. The browser, HTTP routes and queue integrations exercise different boundaries.

| Capability                | Create / read                               | Update / invalid transition                | Denial / replay / concurrency                            | Removal / consistency                                                |
| ------------------------- | ------------------------------------------- | ------------------------------------------ | -------------------------------------------------------- | -------------------------------------------------------------------- |
| IAM and Account           | Signed chat registration and login          | Switch identity                            | Foreign origin denied, registration replay               | Sign out, reload and compare identity                                |
| Organization / Enterprise | Establish both, inspect ownership           | Stale version rejected                     | Non-owner creation and deletion rejected                 | Reread owner and member list                                         |
| Enterprise eligibility    | Read own directory across two organizations | Add and remove membership                  | Hidden enterprise and sibling account denied             | Recheck after last source disappears                                 |
| Teams / membership        | Create team, add user                       | Grant and revoke team membership           | Unauthorized add, stale add                              | Delete team and remove member                                        |
| Enterprise team grants    | Link and list an enterprise team            | Grant write and create an issue            | Stale grant rejected after unlink                        | Relink restores base read only                                       |
| Repository                | Create and list private repository          | Versioned write role, reject stale version | Three browser contexts, repeated creation, denied writes | Revoke and reread through a new login                                |
| Issues                    | Create and list                             | Close and reopen, stale reopen             | Concurrent same request ID and denied creation           | Reread one issue after rejection                                     |
| Discussions               | Create category and thread                  | —                                          | —                                                        | Reread thread after leaving page                                     |
| Projects / tasks          | Create private project and personal task    | Complete task                              | Project request replay and separate actor list           | Reload completed task                                                |
| Version control           | Initialize and push text                    | Reject stale head, push new revision       | Unauthorized read and push, request replay               | Read old and new content by reference                                |
| Notifications             | Assign issue and reload inbox               | Reject stale reassignment                  | Only one matching notice                                 | After revocation the inbox is empty and hides the title              |
| Finance                   | Create personal draft and list              | Update and reject stale revision           | Mismatched actor denied                                  | Verify unchanged value and other actor isolation                     |
| Approval                  | Attach PNG, submit and reread               | Missing evidence and stale rejection       | Member cannot self-approve                               | Same submission replays, manager approval persists and removes draft |

Remaining product checks include discussion moderation, project removal, notification read and archive actions, repository attachment uploads and disbursement settlement. Do not infer these from a successful draft or inbox render.

### Access and delivery boundaries

Use an owner, a direct writer and a separately registered outsider. Inspect both list and Issue HTTP results. A denied write must leave owner-visible state unchanged. Check the repository heading after refresh, history navigation and a fresh login. A passive tab has a separate access expiry policy in RepositoryProvider. This test does not require instant cross-device eviction.

The deployed registration postback replies inline. No production postback currently selects push delivery in the LINE webhook registry. The worker integration therefore supplies a synthetic ChatEntry at the event selector and runs real Firestore transactions, command and delivery processors against the local simulator. It reorders duplicate batches, abandons a lease, retries after losing a successful acknowledgement and checks provider receipts. It also checks expired and consumed reply tokens. This does not simulate a process crash or prove business authorization for a future queued command.

### Device acceptance record

Use only the [test channel procedure](../integrations/line/README.md#真機開發). Record the SHA, device, OS, LINE release, test channel alias, time, expected outcome and observed result. Keep tokens and identifiers out of the record. All rows require a real device.

| Step                            | Pass condition                                                                                        |
| ------------------------------- | ----------------------------------------------------------------------------------------------------- |
| HTTPS tunnel and Webhook Verify | Only the signed endpoint is reachable externally. Verify succeeds and unsigned traffic is rejected.   |
| LIFF launch in LINE WebView     | Initialization completes and the selected test identity matches the account menu after reload.        |
| Deep link                       | Authorized resource opens after authentication. The other actor cannot see its private title.         |
| Rich Menu                       | Compare the test channel's active areas and destinations with the local rendering. Exercise each tap. |
| Webhook and redelivery          | Correlate the signed event with one business effect on reread.                                        |
| Sign out and switch accounts    | Back navigation and reopening the deep link cannot recover the previous actor's data.                 |

Stop the tunnel and worker and remove only this run's synthetic data when finished.

### Independent model checks

Run `pnpm exec tsc -p tests/properties` and `pnpm exec vitest run --config tests/properties/vitest.config.ts`. Reader and writer histories compare membership and version after each step. The boundary table checks ownership, deferred account lookup and safe version limits. Admission preserves active event order and skips standby events. Delivery checks cover ordered retry keys, acknowledgement and retry classification. Seed 42 and constructed cases accompany randomized runs. Calibration intentionally corrupts observations. Reproduce mutation analysis with `pnpm test:oracles --seed 42` in the [Oracle workflow](../../../.github/workflows/oracle-docs.yml). Review gaps and unowned helpers separately. A completed scan does not certify every mutant was killed.

Verification runs against isolated emulator identities. Failure artifacts may include synthetic sessions. Keep them private and expire them after two days. Pull requests do not upload traces.
