# IAM 開發導覽

## 路徑責任總覽

IAM 保有邀請紀錄與核銷交易；不複製 Relationship 純模型或 Account 名冊。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["IAM · 資格與核銷"]
    Root --> N1["Application · 具名授權／委派／邀請用例"]
    Root --> N2["Contracts · 公開契約"]
    Root --> N3["Relationship · Membership／Ownership／Access／Permission／Invitation 純規則"]
    Root --> N4["Account · 名冊與 Team 寫入"]
    Root --> N5["Repository · 庫授權來源"]
```

[現行架構 · 領域模組的開發基線](../../../docs/development/architecture.md#領域模組的開發基線)

Account 名冊與直接 Owner → IAM；Repository 庫角色紀錄 → IAM；IAM → 判定有效資格與存取；IAM → 判定邀請核銷。

## 程式安置

- 判定目前能否讀取或管理資源，從 [Relationship 純權限模型](../relationship/model.md) 查有效角色與操作資格，再沿 IAM 具名用例核對來源。
- 處理成員或 Owner 資格變更，從 [Relationship Membership](../relationship/domain/relationship/membership.ts) 查限制，再回到名冊所有者確認寫入。
- 處理邀請時，從 [Relationship Invitation](../relationship/domain/relationship/invitation.ts) 查期限，並沿 IAM 核銷用例重驗條件。接受後的實際存取仍依當前資格判定。

## 公開入口

[公開契約](contracts/) · [操作與驗收](ports.md) · [邀請核銷、到期與撤權](../../../tests/integration/access-invitations.test.ts)。

## 依驗收目標選模組

- [access-invitation](../relationship/domain/relationship/invitation/README.md) — 核對已核銷邀請的重送結果。
- [authorization](../relationship/domain/relationship/access/README.md) — 撤銷角色後重查同一操作。
- [membership](../relationship/domain/relationship/membership/README.md) — 區分委派操作與名冊寫入。

<a id="architecture"></a>

## 架構與責任

### 責任邊界

[章程](CONTEXT.md) · [領域地圖](../domain-map.md)

### 領域模組

- [存取評估](../relationship/domain/relationship/access/README.md)
- [成員資格](../relationship/domain/relationship/membership/README.md)
- [存取邀請](../relationship/domain/relationship/invitation/README.md)

## 驗收規格

<a id="spec-驗收案例"></a>

### 驗收案例

當前名冊與世代 → 判定有效角色；資源與直接指派 → 判定有效角色；團隊授權 → 判定有效角色；判定有效角色 → 按本次操作判定資格。

[交付階段](CONTEXT.md) · [操作與資格](ports.md) · [判定依據](model.md) · [共用流程](../README.md#變更與驗收流程) · [責任邊界](#architecture)

### 對照案例

同一操作者，僅 R1 有直接讀權 → 可讀私有庫 R1；同一操作者，僅 R1 有直接讀權 → 拒絕私有庫 R2；可讀私有庫 R1 （撤除唯一來源）→ 重算 R1 資格，不沿用先前允許。

[章程](CONTEXT.md) · [can-read-repository.ts](../relationship/domain/relationship/permission.ts) · [相關測試](../../../tests/integration/repository-named-access.test.ts)

## 施工順序

名冊變動後重新評估有效角色。

## 待核對

- [ ] 名冊變動後重新評估有效角色，附操作與測試路徑。
