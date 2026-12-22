# 資源目錄的帳戶範圍

## Purpose

分頁和搜尋都要依當前帳戶範圍選取來源。

```ts
directoryOwners(subject, selection, members) // → only the explicitly selected owner when a scope is specified
directoryOwners(subject, undefined, members) // → personal and current organization owners only
```

## Scope

個人、組織成員來源、指定擁有者。只檢查專案來源範圍。

## Laws

### ORG-DIR-02

未指定範圍時只選本人及現有組織來源。企業與團隊身分不能擴大範圍。指定範圍時，只把指定擁有者傳給來源查權。

## Authority

[Organization 帳戶範圍](../../../docs/domain/organization.model.md#domain-account-cases)

## Invariants

目錄選取不授予資源權限，查閱仍由專案來源判定。

## State Transitions

加入組織、撤銷資格、限定擁有者及移除限定範圍。

## Edge Cases

多重成員來源、企業成員、團隊路徑及空名冊。

## Counterexamples

指定來源後仍查詢其他組織。

## Known Limitations

只觀察查詢交付的範圍，不證明下游實際權限及分頁完整性。

## Unresolved Design Decisions

此範圍無待決政策。
