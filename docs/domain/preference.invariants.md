# 私人偏好 · 不變量與驗收

驗收反例：切換帳戶後提交舊畫面的設定，必須拒絕且不改變另一帳戶。

[模組清冊](README.md) · [領域模型](preference.model.md) · [不變量](preference.invariants.md) · [集合歸屬](../../src/contexts/collections.json) · [驗證依據](../oracles/README.md)

## 決策條件

- **MUST** bind the requested account to the authenticated subject and update only an existing account.
- **MUST NOT** publish private choices, infer writes from device defaults or adjust business dates.
- **SHOULD** exercise account switches, missing documents, repeated choices and failed commits.

<a id="ports"></a>

## 契約與驗收

The IAM profile transport keeps account.profile.setInterfaceLocale. [Command](../../src/contexts/platform/application/preference-set-interface-locale.service.ts) accepts the authenticated subject and an injected write function. Deny mismatch before storage. Propagate not-found and commit failure.

[Firestore](../../src/contexts/governance/adapters/outbound/persistence/iam/firestore/iam-profile.server.ts) reads users/{uid} in the transaction and updates only interfaceLocale. No root collection transfer. Repeated selection avoids an update. Session and message renderers consume the private value only for the resolved account.
