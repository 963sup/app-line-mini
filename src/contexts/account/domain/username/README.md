# account / username · 公開名稱 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[register-line.ts](../../application/commands/identity/register-line.ts)、[change-username.ts](../../application/commands/username/change-username.ts)、[slug.ts](../../application/commands/username/slug.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

A 更名，舊名保留給 A （用新名或舊名解析）→ 按現行資格重驗目標讀權；A 更名，舊名保留給 A （按現行資格重驗目標讀權 占用保留名）→ 拒絕；A 更名，舊名保留給 A （A 更名，舊名保留給 A 取回舊名）→ 依現行資格判定；A 更名，舊名保留給 A （刪除帳戶）→ 仍不釋出保留名稱。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [username.ts](username.ts) · [相關測試](../../../../../tests/integration/account-username.test.ts)

<a id="spec-網址與可見性"></a>

### 網址與可見性

| 資源 | 正式網址 | 名稱範圍 |
| --- | --- | --- |
| User、Organization | `/:username` | 共用平台根名稱 |
| Enterprise | `/enterprises/:enterprise` | 企業集合 |
| Enterprise Team | `/enterprises/:enterprise/teams/:slug` | 所屬企業 |
| Organization Team | `/orgs/:username/teams/:slug` | 所屬組織，保留 `/:username/teams/:slug` |
| Repository | `/:username/:name` | 所屬個人或組織 |
| Organization Project | `/orgs/:username/projects/:number` | 組織內編號，登入後解析 |
| Issue、Discussion、Pull Request | [儲存庫子資源](../../../../app/pages/README.md) | 庫內種類與編號 |

- 請求名稱 → 現名與請求鍵指向同一有效目標？；現名與請求鍵指向同一有效目標？ （否）→ 不揭露；現名與請求鍵指向同一有效目標？ （是）→ 讀取目的。
- 讀取目的 （企業、組織或儲存庫摘要）→ 目標 Public？；目標 Public？ （是）→ 僅名稱；目標 Public？ （否）→ 不揭露。
- 讀取目的 （業務資料）→ 登入且來源授權？；登入且來源授權？ （是）→ 穩定 ID 路由；登入且來源授權？ （否）→ 不揭露。

- **MUST** 子資源重驗 Owner、集合及當前世代。公開庫可獨立於私人組織分享，回應不帶 Owner 名冊。使用者個人檔案沿用登入限制。上層公開時，下層仍依各自設定決定可見性。
- **MUST** 名稱寫入重查管理資格、版本及世代。舊名保留，重送不回滾現名。帳戶刪除、庫移轉與團隊重建後，原綁定不得授予新目標存取權。
- 相容遷移沿用 ID、現名、歷史鍵及收據。Repository 網址名稱沿用 Account 的 Slug，顯示名稱沿用 Repository 的 `name`，可保留中文。既有未命名資源保留 ID 網址，Owner 可在一般設定補填。顯示名稱變更不改寫已分享網址。

[名稱驗收](../../../../../tests/integration/account-slug.test.ts) · [瀏覽器驗收](../../../../../tests/browser/profile.spec.ts)

## 施工順序

## 待核對

- [ ] 改名後檢查歷史名稱歸屬，附操作與測試路徑。
