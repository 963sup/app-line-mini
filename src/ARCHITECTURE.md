# src · 目標架構

採用模組化單體。Context 擁有業務決策，Port 描述需要的能力，Bootstrap 選擇實作。
目錄樹描述目標職責。新增子目錄以實際消費者為準，現行匯入權限以[跨邊界依賴矩陣](../docs/development/architecture.md#跨邊界依賴矩陣)為準。

## 第一層目錄

```text
src/
├── interfaces/      使用者與外部系統入口
│   ├── app/         頁面、版型與使用者互動
│   ├── routes/      框架根路由與 HTTP API
│   ├── shadcn/      無業務語意的 UI 原語
│   └── webhooks/    LINE、Telegram 回呼路由與接收器
├── bootstrap/       組裝用例與注入實作
├── contexts/        業務模型、用例、輸入輸出埠、轉接器與公開契約
├── core/            跨域純協定
├── infrastructure/  SDK、儲存與執行機制
└── environments/    分執行環境的設定
```

## 靜態依賴方向

A → B 表示 A 可以匯入 B 指定的公開入口。權限不具傳遞性，也不自動允許反向匯入。
型別、動態匯入與重新匯出均適用。下表連結指向各層目標結構。

| 匯入端                                                     | 允許方向與用途                                                                                         | 禁止方向                                                                                |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| [app](interfaces/app/ARCHITECTURE.md)                      | → shadcn、Context 入站轉接器的具名 RPC、Contexts 客戶端契約、Infrastructure 指定瀏覽器入口             | → routes/api、Bootstrap、伺服器實作或機密                                               |
| [shadcn](interfaces/shadcn/ARCHITECTURE.md)                | → 層內模組與必要 UI 套件                                                                               | → 其他 src 層                                                                           |
| Webhooks                                                   | → 同通道 Bootstrap 公開入口。接收器可使用 Core 與所需入站協定轉換                                      | → UI、資料庫、出站轉接器與業務決策                                                      |
| [routes](interfaces/routes/ARCHITECTURE.md) 的 HTTP 與 RPC | → Context 的 adapters/inbound、Bootstrap 具名入口、Contexts 操作契約、Core、必要的 HTTP 機制與具名設定 | → App、出站轉接器、模型服務或資料庫實作                                                 |
| [adapters](contexts/ARCHITECTURE.md#context-adapters)      | → 同一 Context 同方向模組、Core、核准的公開契約與所需技術機制                                          | inbound 與 outbound 互引、跨 Context 私有依賴或直接匯入用例實作。入站不可依賴持久化契約 |
| [bootstrap](bootstrap/ARCHITECTURE.md)                     | → Contexts 公開用例與 Port、Adapters 雙向入口、Infrastructure 伺服器入口、Core、Environments           | → Domain 內部實作、App 或 Routes                                                        |
| [Context 核心](contexts/ARCHITECTURE.md)                   | → 本域模組、Core、逐項核准的跨域公開契約                                                               | → 其他域私有模組、技術實作、組裝層或介面層                                              |
| [core](core/ARCHITECTURE.md)                               | → 層內純協定，外部驗證例外見分層文件                                                                   | → 其他 src 層                                                                           |
| [infrastructure](infrastructure/ARCHITECTURE.md)           | → Contexts 公開 Port、資料與事件契約、Core、對應環境設定及技術套件                                     | → 用例實作、Bootstrap、App 或 Routes                                                    |
| [environments](environments/ARCHITECTURE.md)               | → 層內解析器與設定工具                                                                                 | → 其他 src 層與 SDK 客戶端                                                              |

### 框架入口與例外

- router.tsx → 產生的路由樹與錯誤畫面。路由樹連接根路由、頁面、版型及 API。
- interfaces/routes/__root.tsx → App 外框、樣式、語系、shadcn 與客戶端契約。此例外不延伸至 HTTP 或 RPC。
- start.ts → 請求中介層。server.ts → 伺服器入口與語系。瀏覽器依賴鏈不得觸及伺服器憑證。
- Context 內部由 Application → Domain。用例依賴自己定義的出站 Port，具體實作依賴該契約。

## 執行時呼叫與依賴反轉

以需要通知的寫入操作為例，以下順序描述執行流程，不能據此新增匯入。

1. App 呼叫具名 RPC。Routes 驗證輸入與工作階段，呼叫 Bootstrap 已組裝的用例。
2. 用例請 Domain 檢查狀態轉換，透過注入的 Port 在同一交易內保存資料與待投遞記錄。
3. Infrastructure 完成提交。背景工作透過出站轉接器組合訊息，再由注入的供應商函式投遞。

用例在執行時會呼叫儲存實作，但原始碼只認識 Port。Bootstrap 同時認識用例與實作，
因此替換 SDK 無須讓 Context 匯入 Infrastructure。

## OpenAI

[Bootstrap](bootstrap/ARCHITECTURE.md) 同時匯入出站辨識轉接器和 [OpenAI 公開入口](infrastructure/integrations/openai/README.md)。兩者不互相匯入。Routes 只呼叫已組裝的具名操作。

## 地點選擇

[App 的 LocationPicker](interfaces/app/ARCHITECTURE.md#repository-地點選擇) → [Infrastructure 的瀏覽器地圖入口](infrastructure/ARCHITECTURE.md#browser-maps)。定位與搜尋結果只供預覽，儲存沿用 Repository 既有授權與版本檢查。

## Repository 多地點

[Repository](../docs/domain/repository.model.md#scope) 擁有地點集合與治理版本。[Resource Human](../docs/domain/workforce.model.md#domain-attendance-model) 依同一交易取得的距離和定位精度判斷簽到與簽退。Google Places 僅提供候選，不授予任何打卡資格。

## 組織地圖

從組織的儲存庫清單或組織儲存庫的位置頁展開地圖。App → 具名清單 RPC → Bootstrap → Repository 查詢。伺服器依目前權限產生地點列，兩種視圖共用同一個查詢。地圖不授予讀寫或打卡權限。
