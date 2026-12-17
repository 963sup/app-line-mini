# Follow（追蹤）領域契約

[現行架構 · 領域模組的開發基線](../../../../../docs/development/architecture.md#領域模組的開發基線)

- 追蹤是 User 到 User 的有方向關係，以穩定的 `followerId` 與 `followedId` 識別。拒絕自我追蹤，每一方向至多一筆有效關係。追蹤與取消追蹤由 Account 用例處理，重送與並行寫入須維持唯一性。

同一份有方向的關係 （Following）→ 頁面主人是 followerId；同一份有方向的關係 （Followers）→ 頁面主人是 followedId；頁面主人是 followerId → 按現行可見性及授權過濾名單和計數；頁面主人是 followedId → 按現行可見性及授權過濾名單和計數。

- 寫入時以可信身分取得追蹤者。

追蹤清單沿用 Account 公開摘要，欄位限平台 User ID、顯示名稱及使用者填寫的 Bio、公司、地點與頭像網址。讀取主體資格依 [IAM 摘要政策](../../../iam/CONTEXT.md#資源操作能力)。

[GitHub Following People](https://docs.github.com/en/get-started/exploring-projects-on-github/following-people)

[對應驗收](../../tests/integration/follow/set-follow.test.ts)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[set-follow.ts](../../application/commands/follow/set-follow.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

- A 對目標 B 發出追蹤 → 目標為本人？；目標為本人？ （是）→ invalid，不呼叫寫入埠；目標為本人？ （否）→ 有目標讀權？。
- 有目標讀權？ （否）→ forbidden，不呼叫寫入埠；有目標讀權？ （是，含同向重送）→ A → B 只保留一條關係；A → B 只保留一條關係 （取消 A 對目標 B 發出追蹤 → 目標為本人？）→ B → A 的追蹤不變。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [set-follow.ts](../../application/commands/follow/set-follow.ts) · [相關測試](../../tests/integration/follow/set-follow.test.ts)

## 施工順序

## 待核對

- [ ] 重複追蹤後核對關係數，附操作與測試路徑。
