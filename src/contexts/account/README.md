# Account 開發導覽

## 路徑責任總覽

Account 持有名冊、Team、歸附與直接 Owner 的寫入；有效授權另由當前來源決策。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Account · 帳戶事實"]
    Root --> N1["user／identity／username／profile · 身分與名稱"]
    Root --> N2["enterprise／organization／team／ownership · 治理名冊"]
    Root --> N3["group-binding · 渠道綁定"]
    Root --> N4["gist／follow／sponsors／achievement／reminder · 個人能力"]
    Root --> N5["Relationship · 純關係規則"]
```

[現行架構 · 領域模組的開發基線](../../../docs/development/architecture.md#領域模組的開發基線)

Account 帳戶身分、個人資料 → 成員名冊、直接 Owner、Team；成員名冊、直接 Owner、Team → IAM 評估有效授權；Repository 與 Project 持有資源歸屬 → IAM 評估有效授權。

## 程式安置

- 登入與註冊先區分自然人帳戶（`user`）、LINE 身分（`identity`）與公開名稱（`username`）。
- 調整成員資格時，從 `ownership` 核對直接 Owner 和名冊，再查 `enterprise`、`organization` 與 `team` 的歸附關係。群組配對與在席狀態由 `group-binding` 管理。
- 個人資料、追蹤、Gist、贊助、成就與提醒分別由 `profile`、`follow`、`gist`、`sponsors`、`achievement`、`reminder` 管理。

## 公開入口

[公開契約](contracts/) · [操作與驗收](ports.md) · [刪除帳戶與重試身分清理](../../../tests/integration/resource-lifecycle.test.ts)。

## 公開網址

- Repository 使用 `/{username}/{slug}`，Organization Team 使用 `/{username}/teams/{slug}`。擁有者先設定 Username，再於資源設定指定 Slug。顯示名稱不參與占名，原有 ID 路徑仍可用。
- [Account](application/commands/username/slug.ts) 在同一交易核對來源權限、世代、版本、目前與申請的鍵和操作者收據。Repository 封存後只能讀取，Team 設定需要組織管理權與 Team 進入資格。
- `accountSlugs` 分別儲存不可覆寫的名稱綁定、各世代現名和成功收據。移轉或重建不繼承舊世代名稱。解析需通過 Username 和來源的即時讀取資格，找不到或無權時不回傳目標。參見 [Core 契約](../../core/README.md) 和 [Emulator 案例](../../../tests/integration/account-slug.test.ts)。

## 依驗收目標選模組

- [achievement](domain/achievement/README.md) — 重送達成事件時核對首次紀錄。
- [enterprise](domain/enterprise/README.md) — 核對企業與所屬組織的管理範圍。
- [follow](domain/follow/README.md) — 重複追蹤後核對關係數。
- [gist](domain/gist/README.md) — 檢查非擁有者的讀取範圍。
- [group-binding](domain/group-binding/README.md) — 解除配對後檢查舊能力窗口。
- [identity](domain/identity/README.md) — 檢查同一外部身分重複綁定。
- [organization](domain/organization/README.md) — 變更歸附時核對兩端權限。
- [ownership](domain/ownership/README.md) — 區分直接 Owner 與推導角色。
- [profile](domain/profile/README.md) — 依讀者資格核對可見欄位。
- [reminder](domain/reminder/README.md) — 來源期限變更後重新判定提醒。
- [sponsors](domain/sponsors/README.md) — 區分收藏與刊登管理資格。
- [team](domain/team/README.md) — 移除團隊連結後重查有效資格。
- [user](domain/user/README.md) — 區分帳戶識別與可變名稱。
- [username](domain/username/README.md) — 改名後檢查歷史名稱歸屬。

<a id="architecture"></a>

## 架構與責任

### 責任邊界

[章程](CONTEXT.md) · [領域地圖](../domain-map.md)

### 領域模組

- [個人期限提醒](domain/reminder/README.md)
- [群組綁定](domain/group-binding/README.md)
- [使用者帳戶](domain/user/README.md)
- [公開名稱](domain/username/README.md)
- [企業治理](domain/enterprise/README.md)
- [組織歸附](domain/organization/README.md)
- [身分綁定](domain/identity/README.md)
- [直接所有權](domain/ownership/README.md)
- [團隊治理](domain/team/README.md)
- [個人資料](domain/profile/README.md)
- [使用者追蹤](domain/follow/README.md)
- [個人資源庫](domain/gist/README.md)
- [贊助刊登與收藏](domain/sponsors/README.md)
- [首次成就](domain/achievement/README.md)

## 驗收規格

<a id="spec-驗收案例"></a>

### 驗收案例

帳戶名冊異動 → 提供當前成員事實；提供當前成員事實 → IAM 重新判定有效資格；IAM 重新判定有效資格 → 來源核對操作條件。

[交付階段](CONTEXT.md) · [操作與資格](ports.md) · [判定依據](model.md) · [共用流程](../README.md#變更與驗收流程) · [責任邊界](#architecture)

### 對照案例

移除 A 的直接成員資格 → 依現行名冊重算；依現行名冊重算 （仍有有效企業團隊連結）→ 核對組織成員；依現行名冊重算 （另查直接指派）→ 核對直接 Owner；核對組織成員 -. 不可推定 .-> 核對直接 Owner。

[章程](CONTEXT.md) · [Owner 判定](../relationship/domain/relationship/ownership.ts) · [相關測試](../../../tests/integration/team-membership.test.ts)

## 施工順序

名冊異動後，資格判定仍由 IAM 負責。

## 待核對

- [ ] 名冊異動後，資格判定仍由 IAM 負責，附操作與測試路徑。
