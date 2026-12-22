# 一般使用者的企業有效組織資格

## Purpose

依本人目前有效組織推導企業資格，避免撤銷一個來源時誤刪其他資格。

```ts
enterpriseMembershipSources('u', rows) // → one source per qualifying organization
membershipDirectory('u', direct, organizations) // → loses enterprise membership when last qualifying source disappears
```

## Scope

IAM 的直接名冊、連結團隊、組織歸屬與本人目錄。只判定一般使用者。

## Laws

### IAM-ENT-01

每個企業各自合併本人當前有效的組織來源。相同組織只計一次，最後來源消失即失去該資格。企業直接名冊與獨立單庫角色不構成組織來源。

## Authority

IAM-ENT-01 依據 GitHub Enterprise Cloud 的 [組織成員資格](https://docs.github.com/en/enterprise-cloud@latest/admin/managing-accounts-and-repositories/managing-roles-in-your-enterprise/abilities-of-roles) 與 [企業團隊](https://docs.github.com/en/enterprise-cloud@latest/admin/managing-accounts-and-repositories/managing-users-in-your-enterprise/create-enterprise-teams)，揭露遵循 [Organization](../../../docs/domain/organization.model.md#model)。

## Invariants

只合併同一本人及同企業的有效組織，保留獨立單庫角色。隱藏的企業不因推導而出現在目錄。

## State Transitions

加入 A、同時由團隊加入 A、加入 B、撤銷 A、移除 B 或解除歸屬。每次由新快照重算。

## Edge Cases

不同企業、重複來源、無歸屬、未加入組織的企業直接成員。

## Counterexamples

漏算第一個來源或在最後一個來源消失後仍保留資格。

## Known Limitations

不判定 Internal Repository 讀權、特殊角色、授權政策或實際交易隔離。

## Unresolved Design Decisions

Managed Users、Guest Collaborator 及特殊管理角色另案決定。
