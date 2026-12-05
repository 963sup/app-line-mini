# 腳手架的架構邊界

領域、子域、限界上下文及映射的識別與記錄方式見[戰略設計詞彙](strategic-design.md)。

七個 Context 的能力所有權與子域分類見[子域](subdomains.md)。以[基礎驗收矩陣](foundation-acceptance.md)核對契約和可操作的入口。

| 責任 | 所在位置 |
|---|---|
| 頁面與外部 HTTP 入口 | [檔案路由](../../src/routes/) 使用原生 TanStack Start 機制。 |
| 身分、事件與投遞 | [LINE 平台模組](../../src/integrations/line/) 處理 LIFF 狀態、token 驗證、原始本文驗簽、事件分派及回覆佇列。資源授權留給各用例。 |
| 視覺元件 | [共用元件](../../src/shadcn/components/ui/) 使用 shadcn/ui Base Nova。 |
| 組裝與模式選擇 | [Composition Root](../../src/composition/) 初始化 LIFF、選用身分驗證實作，並將聊天入口註冊到 webhook。平台程式只可引用平台、共用函式庫與外部套件。 |
| 業務行為 | 按決策選用領域政策、用例、Port、Adapter 與 Composition。參見[生成指引](feature-generation.md)。 |

## 技術依據

- TanStack Start 採檔案 server routes 與具驗證器的 Server Functions。[Server Routes](https://tanstack.com/start/latest/docs/framework/react/guide/server-routes) · [Server Functions](https://tanstack.com/start/latest/docs/framework/react/guide/server-functions)
- LINE 以原始本文驗簽，依事件來源選擇動作。ID token 由伺服器連同 MINI App channel ID 送交 LINE 驗證。[接收事件](https://developers.line.biz/en/docs/messaging-api/receiving-messages/) · [ID token verify](https://developers.line.biz/en/reference/line-login/#verify-id-token) · [LIFF 初始化](https://developers.line.biz/en/docs/liff/developing-liff-apps/) · [Rich Menu](https://developers.line.biz/en/docs/messaging-api/using-rich-menus/)
- Button 採官方登錄檔，沿用專案本地 cn 與可見焦點樣式。[Base Nova Button](https://ui.shadcn.com/r/styles/base-nova/button.json) · [TanStack 安裝](https://ui.shadcn.com/docs/installation/tanstack-router)
