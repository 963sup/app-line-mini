# 專案文件

維護可追溯的產品需求、架構、設計、開發、維運、參考資料與歷史證據。每項決策保留單一權威來源，文件依責任分類，不依工具或檔案格式任意分割。

繼承 [根層規則](../AGENTS.md) 與 [本目錄指引](AGENTS.md)。現行程式分層依 [架構矩陣](development/architecture.md)，[V2 目標架構](development/architecture-change-v2.md) 不因 README 自動生效。業務不變量依 [來源 Context](../src/contexts/README.md) 的 `CONTEXT.md`。

## 目錄結構

```text
docs/
├── AGENTS.md
├── README.md
├── product/
├── architecture/
├── decisions/
│   ├── README.md
│   ├── pending/
│   ├── accepted/
│   ├── rejected/
│   └── superseded/
├── design/
├── development/
├── operations/
├── reference/
└── archive/
```

以上為目標文件分類。現有目錄為 architecture、decisions、design、development 與 archive；product、operations 與 reference 尚未建立，待有實際文件需求時新增。不預建空目錄，不因分類調整而自動移動現有權威文件。

## 職責矩陣

| 構件          | 所有權                                                     | 不負責                                 |
| ------------- | ---------------------------------------------------------- | -------------------------------------- |
| `AGENTS.md`   | 文件作用域的代理行為與約束                                 | 重複根層規則、取代主題文件             |
| `README.md`   | 文件分類、權威定位、安置及閱讀入口                         | 重複完整規格、宣告能力已交付           |
| product/      | 產品定位、需求、功能範圍、使用者旅程與產品驗收目標         | 定義程式分層或業務不變量               |
| architecture/ | 系統結構、Context 邊界、架構圖及技術選型依據               | 取代現行分層矩陣或來源契約             |
| decisions/    | 編號決策、狀態、取捨與理由                                 | 取代生效規格或驗收證據                 |
| design/       | 具名能力、領域與資料設計、授權、介面、互動、取捨及驗收條件 | 取代 Context 章程或宣告未驗收能力完成  |
| development/  | 現行架構實作矩陣、框架、工具鏈、實作模式及測試方法         | 重定義產品需求或正式維運政策           |
| operations/   | 部署、環境、監控、事故、備份復原及維運 Runbook             | 取代實際平台設定或授權正式寫入         |
| reference/    | API、術語、設定、契約與技術參考索引                        | 建立第二份權威契約或手動維護可生成清冊 |
| archive/      | 已取代規格、歷史評估、驗收基準與證據                       | 作為現行規範或目前驗收結果             |

## 文件引用關係

以下圖與分類矩陣供文件安置、治理及維護時參考，不是一般程式開發必讀內容。日常開發直接使用[文件索引](#文件索引)。

```mermaid
flowchart TD
  subgraph OWN["docs/"]
    P["product/"]
    A["architecture/"]
    J["decisions/"]
    S["design/"]
    D["development/"]
    O["operations/"]
    F["reference/"]
    H["archive/"]
  end
  subgraph DEP["權威來源與證據"]
    C["src/contexts/ · 章程與公開契約"]
    K["package.json / lockfile"]
    R["src/ · 正式入口"]
    E["平台設定與工作流程"]
    T["tests/ · 驗收"]
  end
  J -->|決策涉及的業務規格| C
  J -->|決策依據| T
  S -->|需求與驗收目標| P
  S -->|架構邊界| A
  S -->|業務所有權| C
  S -->|驗收證據| T
  A -->|現行分層矩陣| D
  A -->|Context 邊界| C
  D -->|版本與命令| K
  D -->|實作| R
  D -->|測試| T
  O -->|部署與環境| E
  O -->|操作指南| D
  F -->|契約| C
  F -->|正式入口| R
  F -->|配置與版本| K
  H -->|原基準證據| T
```

箭頭表示主要知識引用與證據來源，不是程式 import、強制閱讀順序或排他性限制，也不要求預先建立對應目錄。引用現行文件須保留原有權威及適用範圍；archive 只對其記錄的歷史基準有效。

## 引用與權威規則

| 文件分類      | 主要權威來源                                     | 責任限制                           |
| ------------- | ------------------------------------------------ | ---------------------------------- |
| product/      | 使用者需求、產品決策、實際入口與驗收證據         | 不以規劃代替已交付能力             |
| architecture/ | 來源章程、現行分層矩陣、實作及官方文件           | 不得平行定義衝突架構               |
| decisions/    | 決定者、定案證據及來源規格                       | 提案與採納均須區分實作進度         |
| design/       | 產品需求、架構、來源 Context、公開契約及驗收     | 不重定義他域事實                   |
| development/  | 架構、來源章程、程式、鎖檔、工具設定及官方文件   | 不以工具慣例取代業務不變量         |
| operations/   | 平台設定、部署入口、工作流程、開發指南及執行證據 | 不含憑證，不授權未經核准的正式操作 |
| reference/    | 來源契約、程式、可生成清冊、鎖檔及官方文件       | 不另立規格或複製易過時資料         |
| archive/      | 原始決策、提交、環境及歷史證據                   | 不可作現行政策                     |

文件可跨類及雙向引用；上表不是排他性白名單。各決策應有單一權威來源，不得建立衝突規範；引用不授予程式依賴、正式寫入或部署權限。

## 文件類型

| 構件                                                    | 安置規則                                                |
| ------------------------------------------------------- | ------------------------------------------------------- |
| 產品定位、需求、使用者旅程、功能範圍、Roadmap           | product/                                                |
| 系統架構、架構圖、Context Mapping                       | architecture/                                           |
| 待裁決問題與決策紀錄（含 ADR）                          | decisions/，依[狀態與編號規則](decisions/README.md)安置 |
| 能力設計、資料模型、授權模型、UI/UX、互動流程及驗收條件 | design/                                                 |
| 技術指南、框架用法、程式規範、開發與測試流程            | development/                                            |
| 環境、部署、監控、故障排除、備份復原、Runbook           | operations/                                             |
| API 參考、術語、配置及技術對照                          | reference/                                              |
| 過時規格、歷史評估及已封存驗收證據                      | archive/                                                |
| 業務不變量、通用語言及 Context 所有權                   | 來源 `CONTEXT.md`、`language.md` 與公開契約             |
| Agent 規則與目錄導覽                                    | 最近共同父層的 `AGENTS.md` 與 `README.md`               |

測試、資安等主題依文件主要責任安置，不另設平行的第一層分類。現有架構矩陣、Operation 指南及 API 路由表維持原路徑，後續搬移須同步所有引用與自動化檢查。

## 文件安置決策樹

此處用於文件分類；程式構件依 [原始碼導覽](../src/README.md) 安置。

```mermaid
flowchart TD
  START["新增或更新文件"] --> J{"記錄一項提案、採納、否決或取代決定？"}
  J -->|是| DR["decisions/"]
  J -->|否| Q0{"已取代的規格或歷史證據？"}
  Q0 -->|是| H["archive/"]
  Q0 -->|否| Q1{"來源 Context 的業務不變量或契約？"}
  Q1 -->|是| C["來源 Context"]
  Q1 -->|否| Q2{"產品需求或使用者目標？"}
  Q2 -->|是| P["product/"]
  Q2 -->|否| Q3{"系統結構或架構圖？"}
  Q3 -->|是| A["architecture/"]
  Q3 -->|否| Q4{"具名能力、資料或互動設計？"}
  Q4 -->|是| S["design/"]
  Q4 -->|否| Q5{"開發工具、實作或測試方法？"}
  Q5 -->|是| D["development/"]
  Q5 -->|否| Q6{"部署或運行維護？"}
  Q6 -->|是| O["operations/"]
  Q6 -->|否| Q7{"查閱契約、設定或術語？"}
  Q7 -->|是| F["reference/"]
  Q7 -->|否| END["先定位既有所有者，不預建分類"]
```

## 文件索引

| 任務                 | 現有入口                                                                                                                                                        |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 產品能力與使用者流程 | [Context 索引](../src/contexts/README.md)、[路由導覽](../src/routes/README.md)                                                                                  |
| 架構                 | [圖面索引](architecture/README.md)、[現行架構](development/architecture.md)、[V2 目標](development/architecture-change-v2.md)                                   |
| 查找、提出或更新決策 | [編號決策索引](decisions/README.md)                                                                                                                             |
| 能力設計             | [GroupScribe](design/groupscribe-capability-extraction.md)、[LINE 交互](design/line-group-interaction.md)、[通知](design/notification-threads.md)               |
| 開發                 | [開發指南索引](development/README.md)、[Operation 開發](development/operations.md)                                                                              |
| 維運                 | [環境導覽](../src/environments/README.md)、[Firebase 整合](../src/infrastructure/integrations/firebase/README.md)、[GitHub 工作流程指南](development/github.md) |
| 技術參考             | [API 路由表](../src/routes/api/README.md)、[Operation 契約](../src/core/operation/README.md)、[專案命令與依賴](../package.json)                                 |
| 歷史資料             | [archive/](archive/)                                                                                                                                            |

### 閱讀順序

先確認本次任務目標、有效 AGENTS 指令鏈與責任分類，再從文件索引按需選取相關章節。涉及業務行為時回到來源 Context，涉及架構或實作時查相關現行規範及開發指南，涉及驗收時核對正式入口及實際測試。

Codex 依 [任務路由矩陣](development/README.md#任務路由矩陣) 使用適用指南、技能、MCP 與 CLI，不在本頁重複定義工具觸發條件或要求全量閱讀。

## 命名規範

以主題命名，採 kebab-case；保留 `README.md`、`AGENTS.md` 等既有慣例。變更檔名或標題時檢查引用與錨點。子目錄按具體責任建立，只有存在局部獨有且必要的約束時，才新增作用域 AGENTS 指引。

## 文件生命週期

文件內容須區分現行規範、目標設計、已驗收能力及歷史證據。數據、圖譜與測試結果記錄版本、環境、命令及範圍；優先引用可生成清冊，不複製完整鎖檔或工具輸出。

- **MUST** 變更決策時同步來源權威及受影響引用；目標架構完成遷移及驗收後才可標為生效。
- **SHOULD** 已取代的規格及歷史證據歸 archive，保留原基準與替代來源；搬移前核對引用及自動化檢查。

## 規範衝突處理

規範衝突、連結失效、證據不足時標記差異並查來源；不能以歷史結果冒充現況；在授權內依來源所有者、現行或目標狀態與實作證據修正權威文件及受影響引用，不將既有違規反寫為允許規則。未建立的分類不提供假連結，不以文件更新代替實作或部署授權。

## 驗收

| 檢查                                        | 通過條件                               |
| ------------------------------------------- | -------------------------------------- |
| 目錄與相對連結                              | 現有入口可定位，規劃目錄標示未建立     |
| 錨點與命令                                  | 對應實際章節及專案 scripts             |
| 權責與規範一致性                            | 單一權威來源；現行、目標、歷史狀態明確 |
| `pnpm exec prettier --check docs/README.md` | Markdown 格式通過                      |
| 證據核對                                    | 驗收主張可追溯至實際執行結果           |

依 [最小充分驗收](development/pnpm.md#驗收入口) 記錄範圍及結果。純文件調整執行受影響文件的檢查；涉及程式、契約、架構驗證器或跨層行為時，依實際變更選擇對應驗收。文件更新不等同 V2 生效、目標目錄已建立或程式測試完成。
