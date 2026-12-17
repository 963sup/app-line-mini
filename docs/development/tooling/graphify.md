# Graphify

用於分析工作樹的架構拓撲、模組依賴與候選呼叫關係。使用 uv 執行與 MCP 設定相同版本的 `graphifyy`。從圖譜尋找跨 Context 入口、依賴集中點、循環候選和影響範圍，再沿有向依賴回查來源。

## 安裝與版本

專案固定使用 `graphifyy==0.9.126`，與 [Codex MCP 設定](../../../.codex/config.toml) 一致。CLI 執行檔名稱是 `graphify`，MCP 執行檔是 `graphify-mcp`；不以同名的其他套件替代。此版本要求 Python >= 3.11.5、< 3.15，建議以 uv 管理 Python 3.12，避免修改系統 Python 或產品的 pnpm 依賴。

先依 [uv 官方安裝指南](https://docs.astral.sh/uv/getting-started/installation/) 安裝 uv，再執行：

```sh
uv python install 3.12
uv tool install --python 3.12 'graphifyy[mcp]==0.9.126'
uv tool list
graphify --help
graphify-mcp --help
```

在 Upstash Box 中，將工具安裝至持久工作區，沿用原有 `/workspace/home/activate`。已完成環境初始化的 Box 直接 source 即可；新 Box 若尚未安裝 uv，先以官方安裝方式設定 `UV_UNMANAGED_INSTALL=/workspace/home/toolchain/bin`。將下列設定加入既有 activate（僅加入一次），再執行上方安裝命令：

```sh
export PATH=/workspace/home/toolchain/bin:$PATH
export UV_TOOL_BIN_DIR=/workspace/home/toolchain/bin
export UV_TOOL_DIR=/workspace/home/toolchain/uv-tools
export UV_PYTHON_INSTALL_DIR=/workspace/home/toolchain/python
```

安裝後確認 CLI 與 MCP 的版本來源一致；MCP 保持預設停用，需要時依 [Codex MCP 按需啟用](../workflow/codex.md#mcp-按需啟用)。CLI 可獨立執行，程式碼圖譜的 AST 更新不需 LLM 或 API key。文件與圖像語意擷取屬另一項工作，不因 CLI 安裝成功而視為完成。

## 查詢規則

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Version{"圖譜涵蓋目標版本？"}
    Version -->|否| Update["依當前工作樹更新圖譜"]
    Version -->|是| Query["以路徑或符號查詢"]
    Update --> Query
    Query -->|關係過廣| Narrow["縮小起點與深度"]
    Narrow --> Query
    Query -->|找到候選| Read["核對實際匯入與呼叫端"]
    Read -->|型別與引用| LSP["Native LSP / AST"]
    LSP -->|需探索不變量與反例| Oracle["TanStack Oracles · 隔離探測及變異"]
    Oracle --> Test
    Read -->|授權與交易| Test["正式入口與隔離測試"]
```

在目標儲存庫根目錄，確認分支、HEAD、工作樹差異及圖譜版本；Box 先執行 `source /workspace/home/activate`。更新前不得覆蓋未提交變更。固定使用以下輸出位置，與 MCP 讀取路徑一致：

```sh
GRAPHIFY_OUT="$PWD/graphify-out" graphify update .
graphify query 'repository-event-bus' --graph graphify-out/graph.json --depth 2 --budget 2000
graphify explain 'repository-event-bus' --graph graphify-out/graph.json
```

未持久安裝 CLI 時，可用 `uv tool run --python 3.12 --from graphifyy==0.9.126 graphify` 代替 `graphify`。更新成功後確認 `graphify-out/graph.json`、`GRAPH_REPORT.md` 及實際生成的 `graph.html`；若語意索引仍待更新，不將程式碼圖譜視為文件或圖像已索引。查詢結果歧義時縮小至具名符號及路徑；圖譜無法更新時記錄原因並直接回查來源。

## 搭配 Native LSP、AST 與 Oracles

Graphify 只定位候選關係，不決定型別、業務所有權、授權或交易正確性。跨域收斂、重構與缺陷探索依下列責任選取證據，小範圍已知符號可直接使用 LSP，不必每次重建全庫圖譜。

| 工具                                                      | 責任與交付證據                                                                                                                     |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Graphify CLI／MCP                                         | 目前工作樹拓撲、依賴集中點、呼叫候選、影響範圍；記錄來源 HEAD 與工作樹差異                                                         |
| [TypeScript Native LSP／AST](typescript-native-lsp.md)    | 定義、引用、型別、別名、重新匯出、實際匯入方向；搬移前預覽、套用後核對                                                             |
| [TanStack Oracles](../workflow/codex.md#tanstack-oracles) | 按 `$oracles-explore` 及來源契約建立獨立預期；隔離探測、生成歷史、種子與最小反例；定向 Mutation Testing 記錄 killed、gaps、unowned |
| [正式架構與契約驗收](../verification/ast.md)              | 以 `pnpm check:architecture` 和適用型別、具名純測試及隔離整合測試驗證；不以圖譜或 mutation 數量代替授權與交易證據                  |

已確認的缺陷應回到原有測試重現，再修正並複驗；Oracles 的套件版本、隔離與變異命令以 Codex 指南為準。圖譜及探索產物均不是新的業務權威。

## 產物保留與清理

- 重複執行時沿用 uv 設定的快取目錄。避免將 `UV_CACHE_DIR` 指到每輪新建的暫存目錄，以免重複下載與保存相同套件。
- 同輪比較需要落盤時，在子 shell 中執行 `comparison_dir=$(mktemp -d) || exit 1`，接著註冊 `trap 'rm -rf -- "$comparison_dir"' EXIT`。將前後版本的原始圖譜及 JSON 存在該目錄，並在子 shell 結束前完成比較或匯出。
- 需要跨工作階段查閱時，只將必要的 `graph.json`、報告和架構視圖分別匯出到 Git 忽略的 `.data/graphify/before/` 與 `.data/graphify/after/`。預設沿用固定檔名，只保留最近一組完整比較。有稽核需求時另外保存所需證據。

## 有向業務架構視圖

依 [AST 生成前置條件](../verification/ast.md) 確認同一工作樹的 i18n 產物已就緒，再執行以下指令，將既有架構驗證所掃描的生產模組以 JSON 寫到標準輸出。需要保存時，依上節僅將視圖命令的輸出重新導向本輪比較的目錄。

```sh
node tests/architecture/architecture.ts --view
```

- 模組以儲存庫相對路徑識別，匯出符號以模組路徑和匯出名稱定位。Context 所有權及公開入口沿用架構驗證器的判定。集合所有權沿用各 Context 的 `firestore-collections.json`。
- 模組依賴由匯入方指向解析出的目標。每筆 AST 證據有語法種類及來源行號。做模組耦合比較時，可按來源與目標合併，同時保留多筆證據。
- JSON 記錄可靜態辨識的 TanStack 入口與 Firestore 呼叫。動態事件處理、資料路徑與執行環境需要沿來源和測試核對。Graphify 社群提供候選關聯，Context 邊界由業務所有權決定。
- 比較前後版本時，先對照模組身份、依賴方向與集合所有權，再從 [Repomix 封裝](../workflow/codex.md#外部文件技能與來源封裝)、AST 與 [LSP](typescript-native-lsp.md) 回查受影響的入口。行號只用來定位證據。

[MCP 設定](../../../.codex/config.toml) · [Graphify 0.9.126 發布套件](https://pypi.org/project/graphifyy/0.9.126/)
