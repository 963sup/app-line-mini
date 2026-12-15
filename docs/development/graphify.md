# Graphify

用於分析工作樹的架構拓撲、模組依賴與候選呼叫關係。使用 uv 執行與 MCP 設定相同版本的 `graphifyy`。從圖譜尋找跨 Context 入口、依賴集中點、循環候選和影響範圍，再沿有向依賴回查來源。

## 查詢規則

1. 需要查圖且現有圖譜未涵蓋目標版本時，從儲存庫根目錄執行 `GRAPHIFY_OUT="$PWD/graphify-out" uv tool run --from graphifyy==0.9.126 graphify update .`，依目前工作樹更新程式碼圖譜 `graph.json` 與報告 `GRAPH_REPORT.md`，並從執行結果確認是否更新 `graph.html`。文件或圖像的語意索引由上游 Graphify 技能更新，有這類變更時也可直接回查目前工作樹中的文件。
2. 用工作樹中的路徑或符號查詢，例如 `uv tool run --from graphifyy==0.9.126 graphify query 'repository-event-bus' --graph graphify-out/graph.json`。Graphify MCP 也讀取這份圖譜。先核對結果的起始節點，結果過廣時縮小深度或錨點。圖譜無法更新時記錄原因，並用原始碼、AST 或 LSP 查證。
3. 沿候選關係回查實際匯入、呼叫位置和測試。動態分派及型別用 [TypeScript Native LSP](typescript-native-lsp.md) 驗證。授權與交易以正式入口及驗收結果為準。

## 產物保留與清理

- 重複執行時沿用 uv 設定的快取目錄。避免將 `UV_CACHE_DIR` 指到每輪新建的暫存目錄，以免重複下載與保存相同套件。
- 同輪比較需要落盤時，在子 shell 中執行 `comparison_dir=$(mktemp -d) || exit 1`，接著註冊 `trap 'rm -rf -- "$comparison_dir"' EXIT`。將前後版本的原始圖譜及 JSON 存在該目錄，並在子 shell 結束前完成比較或匯出。
- 需要跨工作階段查閱時，只將必要的 `graph.json`、報告和架構視圖分別匯出到 Git 忽略的 `.data/graphify/before/` 與 `.data/graphify/after/`。預設沿用固定檔名，只保留最近一組完整比較。有稽核需求時另外保存所需證據。

## 有向業務架構視圖

依 [AST 生成前置條件](ast.md) 確認同一工作樹的 i18n 產物已就緒，再執行以下指令，將既有架構驗證所掃描的生產模組以 JSON 寫到標準輸出。需要保存時，依上節僅將視圖命令的輸出重新導向本輪比較的目錄。

```sh
node tests/architecture/architecture.ts --view
```

- 模組以儲存庫相對路徑識別，匯出符號以模組路徑和匯出名稱定位。Context 所有權及公開入口沿用架構驗證器的判定。集合所有權沿用各 Context 的 `firestore-collections.json`。
- 模組依賴由匯入方指向解析出的目標。每筆 AST 證據有語法種類及來源行號。做模組耦合比較時，可按來源與目標合併，同時保留多筆證據。
- JSON 記錄可靜態辨識的 TanStack 入口與 Firestore 呼叫。動態事件處理、資料路徑與執行環境需要沿來源和測試核對。Graphify 社群提供候選關聯，Context 邊界由業務所有權決定。
- 比較前後版本時，先對照模組身份、依賴方向與集合所有權，再從 [Repomix 封裝](repomix.md)、[AST](ast.md) 與 [LSP](typescript-native-lsp.md) 回查受影響的入口。行號只用來定位證據。

[MCP 設定](../../.codex/config.toml) · [Graphify 0.9.126 發布套件](https://pypi.org/project/graphifyy/0.9.126/)
