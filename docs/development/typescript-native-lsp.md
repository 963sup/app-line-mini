# TypeScript 7 Native LSP

從實際呼叫位置追蹤符號、型別、定義和引用時，使用同一版 TypeScript 原生語言伺服器。若客戶端支援自訂 LSP 指令，以儲存庫為工作區根目錄，使用 stdio 啟動。

```sh
pnpm exec tsc --lsp --stdio
```

1. 客戶端送出 LSP 初始化與檔案開啟通知。從 `initialize` 回應核對 `serverInfo.version`、伺服器能力與實際使用的專案根目錄，再從已知呼叫點驗證跳轉。使用編輯器整合時，版本以編輯器實際選取的 TypeScript 為準。
2. 從呼叫端查 Definition 與 Type Definition。跨模組修改再查 References，改名前預覽候選編輯並核對公開契約、再匯出及生成檔。動態字串、執行期注入與外部消費者另查原始碼、組裝和測試。
3. 用 LSP 查證 [Graphify](graphify.md) 的候選關係和 [ast-grep](ast-grep.md) 的符號含義。客戶端無法啟動時，使用 [TypeScript CLI](typescript.md) 查專案與解析，搭配原始碼回查。
4. 查詢結果列出已確認的定義與參照。變更型別或呼叫端後依 [TypeScript 指南](typescript.md) 驗收；執行期行為以入口測試確認。

[專案 TypeScript 設定](../../tsconfig.json) · [Microsoft 原生實作](https://github.com/microsoft/typescript-go) · [Language Server Protocol](https://microsoft.github.io/language-server-protocol/)
