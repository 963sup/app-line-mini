<a id="playwright-驗收"></a>

# Browser verification

Run `pnpm test:e2e` after [workspace setup](../workflow/environment.md) and `pnpm exec playwright install chromium --only-shell`. Use a clean shell without a running Emulator suite or LINE simulator. The command compiles messages, starts fresh Auth, Firestore and Storage emulators for demo-app-line-mini, seeds two synthetic identities, and starts Playwright. The test server runs Vite in firebase-local mode on 127.0.0.1:15873 with its own LINE simulator. Port conflicts stop the run. One worker owns the session scenario.

## Identity and access

The browser selects an identity through the [LIFF mock](../integrations/line/liff-mock.md). The LINE adapter verifies the token through the simulator. IAM owns the resulting identity and session. The browser can observe the account but cannot grant access. Keep the real application, HTTP handlers, session cookies and Firebase adapters in the path. Never inject trusted actors or replay captured tokens.

| Transition | Evidence | Regression caught |
| --- | --- | --- |
| Guest → developer | Select the synthetic developer on /home, observe token exchange and inspect the account menu | A login redirect without a usable identity |
| Reload | Reopen the menu and check the same name | Identity lost across navigation |
| Sign out → reload | Session deletion succeeds, resume returns no user ID, account menu stays absent | Stale session restored |
| Explicit sign-in → owner | Same tab shows only the second identity in the menu | Stale actor presented after a switch |
| Foreign origin → resume | HTTP 403 without a new cookie | Session negotiation allowed across origins |

Use the screenshot under `test-results/` to inspect the second account. Failed cases retain a screenshot and trace. Keep traces local because they can contain synthetic session material. Inspect a failing trace with `pnpm exec playwright show-trace <trace.zip>`. A visible account proves no resource entitlement.

## LINE private registration

The [registration tests](../../../tests/e2e/line-registration.spec.ts) exercise the HTTP route and IAM through the same local stack. The adapter follows [LINE signature verification](https://developers.line.biz/en/docs/messaging-api/verify-webhook-signature/). Send bytes to preserve even malformed JSON. A signed empty event list succeeds. The application rejects modified bytes with 403 and signed malformed JSON with 400.

A fresh scoped LINE subject sends three signed private messages (start, display name, username). The browser selects that subject through LIFF Mock. Check the registered display name and server session UID. Replay the final event with the same webhookEventId and redelivery flag, then sign in again from a fresh browser context. The account must retain both its name and UID. Inspect registered-account.png in the test output.

Registration runs inline. The simulator rejects reuse of a consumed reply token, so a duplicate reply can log a warning while the event is acknowledged. This checks identity continuity only. It does not count outbound replies, prove that no orphan records exist, or exercise the asynchronous Worker.

## Next scenarios by risk

1. **Repository access.** Create one private repository through its public use case. Give A membership and deny B. In separate browser contexts compare the same resource URL and API response. Revoke A, refresh, and check that neither cached content nor a direct request exposes the private title. Keep authorization in the owning use case.
2. **LINE delivery.** Select a queued operation and submit a signed synthetic event twice through the webhook and Worker. Check one business effect by rereading the resource. Exercise event permutations below the browser layer.
3. **Device acceptance.** Follow the [physical-device procedure](../integrations/line/README.md#真機開發) for real redirects, channel configuration and deep links. Chromium with a mobile viewport covers neither the LINE WebView nor real platform credentials.
