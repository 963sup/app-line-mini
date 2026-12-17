# IAM 開發導覽

## 路徑責任總覽

IAM 管理帳戶、關係與存取。Account 寫入名冊，Relationship 評估純規則，Access 管理邀請與核銷。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["IAM"]
    Root --> Account["Account · 帳戶、身分與名冊"]
    Root --> Relationship["Relationship · 十類關係的純模型"]
    Root --> Access["Access · 資格用例與邀請核銷"]
    Account --> Binding["群組綁定與能力窗口"]
    Account --> Personal["個人資料、追蹤、Gist、贊助與提醒"]
    Account -->|治理事實| Access
    Relationship -->|規則| Access
    Repository["Repository · 庫角色與指派"] -->|當前來源授權| Access
```

[現行架構 · 領域模組的開發基線](../../../docs/development/architecture.md#領域模組的開發基線)

[帳戶模型](model.md#帳戶種類聚合與身分) · [關係規則](model.md#語意與所有權) · [存取與邀請](model.md#邀請與核銷)

## 程式安置

- [身分入口](../../adapters/in/principal.server.ts)驗證來源與憑證後才交付 Principal。登入與註冊先區分自然人帳戶（`user`）、LINE 身分（`identity`）與公開名稱（`username`）。
- 調整成員資格時，從 `ownership` 核對直接 Owner 和名冊，再查 `enterprise`、`organization` 與 `team` 的歸附關係。群組配對與在席狀態由 `group-binding` 管理。
- 個人資料、追蹤、Gist、贊助、成就與提醒分別由 `profile`、`follow`、`gist`、`sponsors`、`achievement`、`reminder` 管理。
- 判定目前能否讀取或管理資源，從 [Relationship 純權限模型](model.md) 查有效角色與操作資格，再沿 IAM 具名用例核對來源。
- 處理成員或 Owner 資格變更，從 [Relationship Membership](domain/relationship/membership.ts) 查限制，再回到名冊所有者確認寫入。
- 處理邀請時，從 [Relationship Invitation](domain/relationship/invitation.ts) 查期限，並沿 IAM 核銷用例重驗條件。接受後的實際存取仍依當前資格判定。

## 公開入口

[公開契約](contracts/) · [操作與驗收](ports.md) · [邀請核銷、到期與撤權](../../../tests/integration/access-invitations.test.ts)。

[刪除帳戶與重試身分清理](../../../tests/integration/resource-lifecycle.test.ts)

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

- [access-invitation](domain/relationship/invitation/README.md) — 核對已核銷邀請的重送結果。
- [authorization](domain/relationship/access/README.md) — 撤銷角色後重查同一操作。
- [membership](domain/relationship/membership/README.md) — 區分委派操作與名冊寫入。

<a id="architecture"></a>

## 架構與責任

### 責任邊界

[章程](CONTEXT.md) · [領域地圖](../domain-map.md)

### 領域模組

各模組的程式入口及回歸案例見[依驗收目標選模組](#依驗收目標選模組)。

## 關係模型與來源責任

來源 ID、版本、Team 世代及當前資格須重驗；純模型不能提交交易。

[章程](CONTEXT.md) · [通用語言](language.md) · [領域模型](model.md) · [公開契約](ports.md) · [純模型模組](domain/relationship/README.md) · [架構](#architecture) · [驗收規格](#spec)

### Repository 權限決策

以 [effectiveRepositoryPermission](domain/relationship/permission.ts)、[Owner namespace](domain/relationship/access-owner.ts) 及 [Membership](domain/relationship/membership.ts) 為實作依據。以下分支是純模型的判定語意，不代表新的 I/O 或交易順序。個人 Owner 的管理資格獨立；組織派生授權須使用與目標 ID 相符的組織快照。團隊授權核對有效成員與 incarnation，合法祖先只提供庫角色，不提供祖先成員資格。

<a id="architecture-case-scoped-permission"></a>

- 僅當目標為組織且 Account 快照 ID 相符，當前有效成員才能貢獻組織來源角色；直接 Owner、基礎角色及有效 Team 世代分別判定。
- 個人 Owner 與獨立直接角色不依賴該組織快照。取有效來源最高角色，分別判定完整讀權與操作資格；封存限制適用異動。
- 公開摘要與具名摘要獨立判定，不提升為完整讀權。提交仍由來源用例重驗資格、版本與狀態。

Owner namespace access 與個別資源權限須各自評估。[規則與回歸案例](#spec)；[正式來源交易](../repository/ports.md)。

<a id="spec"></a>

## 驗收規格

### Owner namespace 與跨來源快照

以下是 [evaluateResourceOwnerAccess](domain/relationship/access-owner.ts) 的純決策。這不是 Repository 角色授權：即使名稱空間不能進入，來源庫的獨立直接角色仍可能有效，另依[權限決策](#architecture-case-scoped-permission)判定。

- 本人：`canManage: true`，`ownerVersion: null`。
- 非本人：僅相同組織快照的有效成員可進入；直接 Owner 才可管理，並附來源版本。其他情況拒絕（`undefined`）。

### 驗收入口

- [跨組織快照、摘要、Team 世代及階層](tests/domain/relationship/can-read-repository.test.ts)
- [本人讀取](tests/domain/relationship/can-read-account.test.ts)
- [存取撤權](domain/relationship/access/README.md#spec-對照案例)、[成員資格與並行](domain/relationship/membership/README.md#spec-對照案例)、[邀請及重送](domain/relationship/invitation/README.md#spec-對照案例)
- 來源命令的共同提交、拒絕後重讀及重送由 [IAM](ports.md) 與 [Repository](../repository/ports.md) 驗證。

<a id="spec-驗收案例"></a>

### 驗收案例

當前名冊與世代 → 判定有效角色；資源與直接指派 → 判定有效角色；團隊授權 → 判定有效角色；判定有效角色 → 按本次操作判定資格。

[交付階段](CONTEXT.md) · [操作與資格](ports.md) · [判定依據](model.md) · [共用流程](../README.md#變更與驗收流程) · [責任邊界](#architecture)

<a id="spec-對照案例"></a>

### 對照案例

移除 A 的直接成員資格 → 依現行名冊重算；依現行名冊重算 （仍有有效企業團隊連結）→ 核對組織成員；依現行名冊重算 （另查直接指派）→ 核對直接 Owner；核對組織成員 -. 不可推定 .-> 核對直接 Owner。

[章程](CONTEXT.md) · [Owner 判定](domain/relationship/ownership.ts) · [相關測試](../../../tests/integration/team-membership.test.ts)

同一操作者，僅 R1 有直接讀權 → 可讀私有庫 R1；同一操作者，僅 R1 有直接讀權 → 拒絕私有庫 R2；可讀私有庫 R1 （撤除唯一來源）→ 重算 R1 資格，不沿用先前允許。

[章程](CONTEXT.md) · [can-read-repository.ts](domain/relationship/permission.ts) · [相關測試](../../../tests/integration/repository-named-access.test.ts)

## 施工順序

名冊變動後重新評估有效角色。

## 待核對

- [ ] 名冊變動後重新評估有效角色，附操作與測試路徑。
