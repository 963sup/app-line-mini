# 私人偏好 · 領域模型

使用者的介面語言隨帳戶保存，裝置語言只在缺少明確選擇時使用。

[模組清冊](README.md) · [領域模型](preference.model.md) · [不變量](preference.invariants.md) · [集合歸屬](../../src/contexts/collections.json) · [驗證依據](../oracles/README.md)

<a id="scope"></a>

## 責任與邊界

An account holder chooses a private language that follows the account across sessions. [Localization](../../src/contexts/platform/domain/preference-localization-interface-locale.model.ts) owns the supported values and subject match. Organization owns account existence and deletion. IAM authenticates. Social public profile and Notification subscriptions have separate purposes.

## 業務用語

Interface locale is an explicit presentation choice. Expected subject is the account the UI was editing. Device locale is a fallback observation. Business timezone belongs to the process that interprets dates.

<a id="model"></a>

## 模型與生命週期

InterfaceLocale is a value with exact equality. The subject check is a policy. InterfaceLocaleCommand carries intent. No separately identified preference aggregate exists.
