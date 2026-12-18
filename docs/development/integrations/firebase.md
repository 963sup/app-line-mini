# Firebase

The Firebase Auth UID identifies the actor. Firestore stores business facts, and Cloud Storage stores objects.

<a id="技能與工具觸發"></a>

## When to use skills and tools

For platform guidance, use the corresponding official skill or the pinned SDK. Verify remote projects, Rules, indexes, and deployment status with an authorized Firebase MCP or native CLI after checking the target and permissions. Verify isolated local behavior with the Emulator and affected tests.

<a id="本機與驗收"></a>

## Local development and verification

When different SDKs access the same data, first identify where the authorization decision takes place.

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Path{"Where does data access originate?"}
    Path -->|Browser| Web["Web SDK"]
    Path -->|Server| Server["Source use case verifies the actor and resource"]
    Web --> Rules["Firestore or Storage Security Rules"]
    Server --> Admin["Admin SDK and service identity IAM"]
    Rules --> Emulator["Test allowed access, denial, and revocation with the Emulator"]
    Admin --> Local["Check use cases and persisted results in isolated tests"]
    Admin --> Remote["Also check IAM bindings in the target environment"]
```

- Check the [lockfile](../../../pnpm-lock.yaml) for the CLI, Web SDK, and Admin SDK versions under `firebase-tools`, `firebase`, and `firebase-admin`, respectively. Compare the installed version with `pnpm exec firebase --version`. Run `java -version` to check the Java requirements in the [integration guide](../../../src/infrastructure/integrations/firebase/README.md#firebase-cli-登入). The `firebase.json` file specifies Rules, indexes, and Emulator connection settings.
- For routine development, use `pnpm dev:firebase` and follow [local LINE development](line/README.md#本機開發) to configure loopback and seed test data. The same section covers exporting development data for reuse.
- To check only that the emulated services start, use the [standalone environment check in the pnpm guide](../workflow/pnpm.md#驗收入口).
- To verify data or authorization behavior, use `pnpm firebase:exec "<command>"`. The wrapper starts Auth, Firestore, and Storage under `demo-app-line-mini`, isolates temporary files, and clears inherited Emulator addresses. Exercise identity exchange and browser behavior separately. Report unavailable coverage. Check denials, data rereads, retries, and concurrency as appropriate for the change.
- Use local rules, data, and use case results as evidence for Emulator checks. Verify production indexes, App Check enforcement, service account permissions, and physical device sessions in the actual deployment environment. Trace failures from the trust boundary where they occur, preserve original SDK diagnostics, and record specific missing permissions or prerequisite services.

<a id="遠端查證"></a>

## Remote verification

[Enable Firebase MCP on demand](../workflow/codex.md#mcp-按需啟用) through the installed CLI. Pass the project’s fixed list of permitted tools to `--tools` for projects, apps, Rules, databases, and indexes. Before querying, compare the target in `.firebaserc` with the returned project identity.

### Google Cloud MCP

The [project configuration](../../../.codex/config.toml) disables all three services by default. For remote verification, enable individual services using configuration overrides supported by the current Codex runtime and supply credentials through the environment. After enabling a service, call its `tools/list` to confirm the available tools and fields.

| MCP                          | When to use it                                                                                                                                                            | Environment variables and query scope                                                                                                                                |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `google-developer-knowledge` | Look up official Google documentation, such as Cloud Storage permissions or IAM roles. Search by public product, API, or permission name.                                 | Send `GOOGLE_DEVELOPER_KNOWLEDGE_API_KEY` through `X-Goog-Api-Key`.                                                                                                  |
| `google-cloud-iam`           | Look up role definitions and check role names and included permissions. Confirm actual grants through IAM bindings on the target resource.                                | `GOOGLE_CLOUD_MCP_ACCESS_TOKEN` supplies the OAuth bearer token. `GOOGLE_CLOUD_QUOTA_PROJECT` sets the quota project. Allowed tools are `get_role` and `list_roles`. |
| `google-cloud-storage`       | List buckets in the target project or inspect metadata for a bucket or specified object. Verify Firebase Storage Rules behavior with the Emulator procedure on this page. | Use the same OAuth token and quota project environment variables. Allowed tools are `list_buckets`, `get_bucket_metadata`, and `get_object_metadata`.                |

Before querying IAM or Storage, verify the target project and resource and use a Google identity authorized for the query. Send the quota project through `X-Goog-User-Project` and specify the query target in the tool arguments. Check the returned role name, bucket name, or object path to confirm the result.

[Firebase configuration](../../../firebase.json) · [Project aliases](../../../.firebaserc) · [Verification wrapper](../../../src/infrastructure/integrations/firebase/emulators/run.sh) · [Firebase Emulator CLI](https://firebase.google.com/docs/emulator-suite/install_and_configure) · [Firebase MCP](https://firebase.google.com/docs/ai-assistance/mcp-server)

Firestore and Storage deny client access by default. Before opening a path, test authorized, anonymous, unauthorized, and revoked access with the same Rules used for deployment. For TanStack DB collections, use a positive near-zero GC delay and verify final-observer unsubscribe; zero disables cleanup in the installed DB RC. Keep Query cache lifetime separate (see [TanStack lifecycle](../stack/tanstack.md#原生資料流與生命週期)). When Snapshot or workspace real-time paths change, verify cross-tab updates, denial and cancellation, and account isolation from the workspace. For production App Check, verify reCAPTCHA Enterprise token exchange on the actual domain, then enable enforcement service by service and read back the enforcement mode.
