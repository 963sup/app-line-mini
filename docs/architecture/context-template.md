# 建立限界上下文

先從業務目標確認子域，再依模型、詞義、團隊與一致性邊界決定 Context。各戰略概念的識別依據、記錄位置與生成規則見[戰略設計詞彙](strategic-design.md)。

```sh
pnpm context:new --strategy
pnpm context:new my-context
```

第一個指令建立願景、子域、上下文關係、邊界決策工作表及跨域規範。第二個指令也會補齊這些共用文件，並在 `src/contexts/my-context/` 建立三份文件。

| 檔案 | 團隊在這裡維護什麼 |
|---|---|
| `CONTEXT.md` | 服務目標、擁有的來源事實、相鄰邊界、用例、狀態、不變量與驗收條件。 |
| `language.md` | 本地詞彙、業務動詞、具體例句與反例；發生同名異義時指出另一方的詞義。 |
| `AGENTS.md` | 供開發與審查遵循的本地規則與適用條件。 |

重跑會補齊缺少的文件並保留已編輯內容。

## 生成與接線規則

- **MUST** 新業務操作按[功能契約生成指引](feature-generation.md)選擇 Command、Query、入口及組裝。將構件放入其行為所屬 Context。跨界的正式能力以具名契約明確匯出。

## 由模型推導接線

從[上下文工作表](../../scripts/generate/templates/context/CONTEXT.md)選定操作，在[關係圖](context-map.md)確認誰擁有資料、誰消費結果。Firestore 文件與查詢由來源 Context 定義，SDK 初始化由 Firebase Integration 維護。

以[實作與審查](context-rules.md)確認依賴方向及操作結果。`pnpm check:architecture` 檢查模組邊界；[契約演進驗收](../../tests/architecture/lifecycle.test.mjs)生成兩個 Context、替換輸出 Adapter，並驗證上游契約異動後消費端的型別與行為。
