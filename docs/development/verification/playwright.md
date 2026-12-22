<a id="playwright-驗收"></a>

# Browser verification

Run `pnpm test:e2e` after [workspace setup](../workflow/environment.md) and `pnpm exec playwright install chromium --only-shell`. Use a clean shell without a running Emulator suite or LINE simulator. The command compiles messages, starts fresh Auth, Firestore and Storage emulators for demo-app-line-mini, seeds two synthetic identities, and starts Playwright. The test server runs Vite in firebase-local mode on 127.0.0.1:15873 with its own LINE simulator. Port conflicts stop the run. A single worker serializes scenarios. The registration helper provisions new users via signed messages. Seeded actors share only the isolated demo project.

## Identity and access

The browser selects an identity through the [LIFF mock](../integrations/line/liff.md#mock-workflow). The LINE adapter verifies the token through the simulator. IAM owns the resulting identity and session. The browser can observe the account but cannot grant access. Keep the real application, HTTP handlers, session cookies and Firebase adapters in the path. Never inject trusted actors or replay captured tokens.

| Transition               | Evidence                                                                                     | Regression caught                          |
| ------------------------ | -------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Guest → developer        | Select the synthetic developer on /home, observe token exchange and inspect the account menu | A login redirect without a usable identity |
| Reload                   | Reopen the menu and check the same name                                                      | Identity lost across navigation            |
| [Private language](../../../tests/e2e/e2e-preference.spec.ts) → reload | Fresh account starts without a preference. Session resumes with the saved language, denies a stale subject and supports replacement. | A successful write may never reach the resumed session. |
| Sign out → reload        | Session deletion succeeds, resume returns no user ID, account menu stays absent              | Stale session restored                     |
| Explicit sign-in → owner | Same tab shows only the second identity in the menu                                          | Stale actor presented after a switch       |
| Foreign origin → resume  | HTTP 403 without a new cookie                                                                | Session negotiation allowed across origins |

Use the screenshot under `test-results/` to inspect the second account. Failed cases retain a screenshot and trace. Treat traces as sensitive even with synthetic identities. Restrict access and retention. Inspect a failing trace with `pnpm exec playwright show-trace <trace.zip>`. A visible account proves no resource entitlement.

## LINE management shortcuts

[Management scenarios](../../../tests/e2e/e2e-line-management.spec.ts) verify the signed group event and the authenticated MINI App against the same Firestore emulator. Create a personal repository, explicitly bind it, then reread the binding through a fresh page. A different group ID without a lookup must fail. Project binding checks creation, readback, removal and rejection of reused proof. Signed private events exercise organization, team, project and repository creation, stale cards and replay. Verify persisted resources through source queries and enterprise creation through MINI App. Browser navigation starts at the app path. Delivery and LINE WebView handoff require a real device.

## LINE private registration

The [registration tests](../../../tests/e2e/e2e-line-registration.spec.ts) exercise the HTTP route and IAM through the same local stack. The adapter follows [LINE signature verification](https://developers.line.biz/en/docs/messaging-api/verify-webhook-signature/). Send bytes to preserve even malformed JSON. A signed empty event list succeeds. The application rejects modified bytes with 403 and signed malformed JSON with 400.

A fresh LINE subject starts registration without typing a name or public ID. An obsolete confirmation and unrelated text cannot grant login. After confirmation, LIFF Mock verifies the display name and server session UID. The browser opens the generated /member-… address and checks its heading. Replaying the confirmation in a fresh session must preserve the UID and public address.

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
| Workforce | Owner publishes an organization schedule | Checkout in two repositories | Direct and quick checkout share the same policy | Personal checkout omits organization totals |
| Issues                    | Create and list                             | Close and reopen, stale reopen             | Concurrent same request ID and denied creation           | Reread one issue after rejection                                     |
| Discussions               | Create category and thread                  | —                                          | —                                                        | Reread thread after leaving page                                     |
| Projects / tasks          | Create private project and personal task    | Complete task                              | Project request replay and separate actor list           | Reload completed task                                                |
| [File and revision](../../../tests/e2e/e2e-information.spec.ts) | Browser multipart upload and HTTP download | Competing appends, same request in separate repositories | Stale actor, cross-repository references and in-flight role loss | Drop the first browser response, observe refresh before manual retry and compare actual Storage paths with retained revisions |
| Knowledge and evidence | Pin the first edition and publish after revision | Verify and withdraw | Deny a peer after revocation; refuse invalid revision locators and suppress mismatched or malformed historical Issue links | Reread through HTTP, preserve earlier revisions and the original historical rows |
| Version control           | Initialize and push text                    | Reject stale head, push new revision       | Unauthorized read and push, request replay               | Read old and new content by reference                                |
| Notifications             | Assign issue and reload inbox               | Reject stale reassignment                  | Only one matching notice                                 | After revocation the inbox is empty and hides the title              |
| Finance                   | Create personal draft and list              | Update and reject stale revision           | Mismatched actor denied                                  | Verify unchanged value and other actor isolation                     |
| Approval                  | Attach PNG, submit and reread               | Missing evidence and stale rejection       | Member cannot self-approve                               | Same submission replays, manager approval persists and removes draft |

Remaining product checks include discussion moderation, project removal, notification read and archive actions, live LINE attachment delivery and production settlement. Do not infer these from a successful draft or inbox render.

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

## Team hierarchy and group delivery

The two-session scenario in [business.spec.ts](../../../tests/e2e/e2e-business.spec.ts) exercises the account contract, committed team snapshot, directory projection and actual repository permission read together. The developer's child starts at Read, gains Write via the parent only after the second session approves, and cannot override the owner's creation policy. The project scenario in [line-management.spec.ts](../../../tests/e2e/e2e-line-management.spec.ts) enters the work form through the group URL, checks out-of-order acceptance and stale delivery, completes quality review and acceptance, then verifies loss of access after removal.

For physical LINE verification, repeat the signed group flow on iOS and Android with the test channel, including a guest, a registered writer, a reviewer and an administrator. Check the native self mention, in-app handoff, session identity, canceled location, denied permission, leave and rejoin, and absence of work details in group replies. Record the device, OS, LINE build, channel alias, build revision and observed result without tokens or user IDs.

### Team governance release evidence

| Scope | Executable evidence | Boundary |
| --- | --- | --- |
| [Organization teams](https://docs.github.com/en/organizations/organizing-members-into-teams/about-teams) | [Lifecycle](../../../tests/oracles/organization/organization-team.oracle.test.ts) and [roster disclosure](../../../tests/oracles/organization/organization-disclosure.oracle.test.ts) | Visible descendants contribute indirect members. Direct assignment and maintainer authority stay separate. |
| [Moving teams](https://docs.github.com/en/organizations/organizing-members-into-teams/moving-a-team-in-your-organizations-hierarchy) | [Review and permission changes](../../../tests/properties/properties-team-governance.test.ts) | Test both request directions, cancellation, rejection, stale revisions and detachment. |
| Repository authorization | [IAM](../../../tests/oracles/iam/iam-repository-permission.oracle.test.ts) and [real grant transactions](../../../tests/e2e/e2e-repository.spec.ts) | Highest live grant wins. Old grants must not revive after unlink and relink. |
| [Enterprise team scope](https://docs.github.com/en/enterprise-cloud@latest/admin/concepts/enterprise-fundamentals/teams-in-an-enterprise) | [Enterprise restrictions](../../../tests/properties/properties-team-alignment.test.ts) and [migration](../../../scripts/check/check-enterprise-teams-emulator.tool.ts) | Exercise inventory and explicit publication in a fresh emulator, verify current slug, remove the link and confirm empty recipients. |
| LINE commands | [Routing](../../../tests/properties/properties-line-management.test.ts), [work state and authorization](../../../tests/properties/properties-line-work.test.ts) and [signed binding](../../../tests/e2e/e2e-line-management.spec.ts) | The signed group identifies a scope. A session with current source access authorizes the action. |

Run pnpm firebase:exec "node scripts/check/check-enterprise-teams-emulator.tool.ts" with an isolated emulator to verify slug resolution and unlinking.
