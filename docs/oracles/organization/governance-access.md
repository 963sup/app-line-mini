# 治理帳戶身分與揭露

## Purpose

同版的另一帳戶或類別錯置的名冊不得提供管理權或公開名稱。

```ts
canManageAccount('u', target, mismatchedAccount) // → false
publicAccountTitle(target, publicAccountWithoutName) // → account identifier
```

## Scope

組織與企業快照。管理資格與公開標題是獨立決策。

## Laws

### ORG-ACCOUNT-01

治理僅接受目標識別、類別均相符的當前在籍直接擁有者。額外限制只能否決。

### ORG-ACCOUNT-02

僅相符且明確公開的帳戶可提供修剪後的名稱，無名稱時使用該帳戶識別。

## Authority

[組織與企業治理](../../../docs/domain/organization.model.md#domain-account-cases)及[公開摘要](../../../docs/domain/organization.model.md#domain-username-cases)。

## Invariants

公開不能授權管理，管理不能將私人標題公開。判定不改寫事實。

## State Transitions

由直接管理轉為撤銷，公開改為不公開，保留識別但更換快照類別。

## Edge Cases

無帳戶、異帳戶、類別矛盾、空白名稱、缺少公開旗標及失效直接指派。

## Counterexamples

錯置來源可管理，私有標題仍可讀取。

## Known Limitations

不涵蓋輸入契約、提交版本、子資源、交易與網址解析。

## Unresolved Design Decisions

此範圍無待決政策。
