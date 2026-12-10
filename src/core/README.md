# 共用核心層

Core 提供與執行框架分離的共用型別、協定與純函式。業務語意與不變量由來源 Context 持有，技術實作由 Infrastructure 提供，Bootstrap 組裝依賴。全庫依賴依[架構規範](../../docs/development/architecture.md)（正在前往 [V2 目標架構](../../docs/development/architecture-change-v2.md)）；本文補充 Core 的開發與安置規則，與 [App 開發規範](../app/README.md) 採一致的章節結構。

## 開發基線

從一句可驗證的行為開始：「誰對什麼提出要求，成功或拒絕時，可以觀察到什麼？」依用例選用下列能力。

| 開發時要回答的問題       | 可沿用的 Core 能力                                                             | 由誰完成判斷或執行                                                                 |
| ------------------------ | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| 誰在操作？請求指向什麼？ | 已驗證的 `Principal`、共用資源欄位解析；需要既有範圍詞彙時使用 `ResourceScope` | 伺服器建立可信身分，來源 Context 解析資源，依 IAM 與來源政策判定權限               |
| 呼叫者可以依賴什麼？     | 對外操作沿用 `OperationContract` 描述輸入、輸出及認證需求                      | 來源 Context 決定 Query 可見的結果、Command 的合法狀態轉移，以及有業務意義的 Event |
| 哪些變更必須一起成功？   | 多個 Port 需共用既有交易時傳遞 `TransactionScope`                              | 用例界定提交邊界，Adapter 執行交易；從正式入口驗證拒絕、回滾及適用的重送結果       |

例如「開啟 All issues」是讀取。入口提供已驗證的查閱者，Repository 定義哪些 Issue 與他相關且可讀。開發者可以先寫出「直接受邀者可看到該筆 Issue，撤權後重新查詢就看不到」的案例，再設計查詢。這個功能可以沿用身分與操作契約，無須先實作通用 Query。

評估新抽象時，試著為各消費者寫出同一個邊界案例。以 `expectedVersion` 為例，若一個契約接受零代表初始版本，另一個從一開始計數，兩者就不能直接共用相同的輸入限制。能共同驗證的行為才是抽取候選，仍由下方安置決策樹確認所有權。這個判斷可在既有用例或測試中完成。

## 目錄結構

```text
core/
├── authorization/    # 預留：通用授權協定
├── command/          # 預留：通用命令協定
├── event/            # 預留：通用事件協定
├── identity/
│   └── principal.ts
├── operation/
│   └── contract.ts
├── query/            # 預留：通用查詢協定
├── resource/
│   ├── input.ts
│   └── scope.ts
└── transaction/
    └── scope.ts
```

目前八個能力目錄中，identity、operation、resource、transaction 有 TypeScript 實作；其餘四個只有 AGENTS.md，沒有公開執行入口。保留預留能力的指令覆蓋，首次有實際消費需求才建立實作。不要求每個目錄建立 index.ts 或共用基底類別。

## 職責矩陣

| 目錄 | 所有權 | 不負責 |
| --- | --- | --- |
| authorization | 預留的通用授權協定 | IAM 角色、權限、具體資源授權決策 |
| command | 預留的通用命令協定 | 具名業務命令、用例分派與技術 Bus |
| event | 預留的通用事件協定 | 領域事件、整合事件所有權、可靠投遞實作 |
| identity | Principal 與共用身分語意 | LINE/Firebase 憑證驗證、帳戶映射、Session |
| operation | 跨傳輸操作契約形狀 | 具名 Operation ID、Schema、HTTP 接線與業務用例 |
| query | 預留的通用查詢協定 | 具體資源查詢、投影、可見性與 UI 快取 |
| resource | 共用資源欄位解析與既有 ResourceScope 詞彙 | 實際資源歸屬、生命週期、授權 |
| transaction | 交易範圍的共用協定 | Firestore Transaction、交易生命週期與跨域業務政策 |

## 靜態依賴

```mermaid
flowchart TD
  subgraph CONSUMERS["指定消費者（依現行架構矩陣）"]
    ROUTES["Routes / 傳輸"]
    BOOT["Bootstrap / 組裝"]
    CTX["Contexts / 業務"]
    INFRA["Infrastructure / 技術"]
  end
  subgraph CORE["core/"]
    subgraph OPERATION["操作與事件協定"]
      OP["operation/"]
      CMD["command/（預留）"]
      Q["query/（預留）"]
      EV["event/（預留）"]
    end
    subgraph ACCESS["身分與資源協定"]
      ID["identity/"]
      AUTH["authorization/（預留）"]
      RES["resource/"]
    end
    subgraph CONSISTENCY["一致性協定"]
      TX["transaction/"]
    end
  end
  subgraph EXTERNAL["已使用的外部套件"]
    VAL["Valibot"]
  end
  ROUTES --> OP
  ROUTES --> RES
  BOOT --> ID
  BOOT --> TX
  CTX --> ID
  CTX --> RES
  CTX --> TX
  CTX -->|"傳輸公開契約"| OP
  INFRA --> ID
  INFRA --> TX
  OP -->|"type import"| VAL
  RES --> VAL
```

箭頭代表主要合法靜態依賴示例，不是完整消費者 AST 實測圖或 Runtime 呼叫順序。subgraph 只表示責任分組。預留節點沒有 API，不代表應實作。Core 目前五個 TypeScript 檔案之間沒有直接 import；外部直接依賴為 operation 的 Valibot 型別及 resource 的 Valibot 驗證函式。上層的實際允許範圍依現行架構矩陣及各目錄規範，不由圖擴權。App 仍使用指定客戶端契約及公開能力，不因 Core 是 Shared 而直接匯入任意 Core 構件。

## 依賴白名單

| 匯入來源 | 允許的 Core 依賴 | 外部依賴 |
| --- | --- | --- |
| identity | 必要具名純協定 | 目前無 |
| operation | 必要具名純協定 | Valibot 驗證協定；目前為型別引用 |
| resource | 必要具名純協定 | Valibot 純驗證 |
| transaction | 必要具名純協定 | 目前無 |
| authorization、command、event、query | 首次實作時依准入規則核對 | 目前無實作、無新增授權 |

MUST 依解析後的路徑核對 import、import type、re-export、可解析的 dynamic import 及循環。新增同層依賴須有實際消費需求；本表不要求建立相互依賴。新增通用外部工具須明確記錄目的、純度與執行環境，並符合現行架構驗收。

MUST NOT 依賴 App、Routes、Bootstrap、Contexts、Infrastructure、Environments、shadcn、LINE/Firebase SDK 或 TanStack 框架；不得透過間接匯入或 barrel 規避。禁止讀取環境、DOM、網路、持久化、憑證、全域業務狀態或具副作用的執行機制。I/O 協定可定義型別，但實作及執行由實際所有者負責。

## 內部構件分類

| 構件 | 安置規則 |
| --- | --- |
| Type / Value | 已有共同語意的身分、資源範圍等型別；不複製 Domain Model |
| Contract | 跨傳輸、跨 Port 的穩定協定形狀；具名業務契約仍由 Context 持有 |
| Schema / Parser | 共用格式驗證及確定性轉換；不判定身分真偽、業務資格或權限 |
| Port | 僅已證明需跨域共用的技術中立協定；預設由實際消費 Context 定義 |
| Pure Function | 不含 I/O 或具體政策的共用運算 |
| Shared Kernel | 既有共同產品語意的受控例外；不得成為無所有權的業務模型集合 |

優先使用具名檔案，不為 Type、Schema、Port 等形式建立根層 types、utils、helpers、services、bus 或 domain 目錄。result、error、pagination、idempotency、concurrency、time 等只是可能的能力分類，沒有實際需求前不建立；不為 CQRS 或 DDD 形式完整而實作通用 Command Bus、Query Bus 或 Aggregate 基底。

## 程式安置決策樹

```mermaid
flowchart TD
  Q["新增或抽取構件"] --> A{"具體業務事實、政策或不變量？"}
  A -->|是| CT["來源 Context / 具名跨域契約"]
  A -->|否| B{"技術 SDK、I/O 或環境？"}
  B -->|是| I["Infrastructure / Environments"]
  B -->|否| C{"組裝、交易接線或訂閱註冊？"}
  C -->|是| BO["Bootstrap"]
  C -->|否| D{"路由或使用者呈現責任？"}
  D -->|是| UI["Routes / App"]
  D -->|否| E{"已有跨域消費或明確全庫協定？"}
  E -->|否| OWNER["保留原所有者"]
  E -->|是| F{"共同語意穩定、純且符合准入？"}
  F -->|否| REVIEW["保留原所有者或重新界定契約"]
  F -->|是| G{"已有適用 Core 能力？"}
  G -->|是| EXIST["使用既有能力"]
  G -->|否| NEW["審查新增具名 Core 協定"]
```

新增或抽取 Core 構件 MUST 有可定位的實際跨域消費者，或明確全庫協定需求；說明原所有者、共同語意、合法消費者、公開入口、依賴及測試。MUST NOT 僅因程式碼相似或預期未來重用而抽取。若來源 Context 已有可用公開契約，優先沿用；若共同產品語意確需 Shared Kernel，依下方治理規則共同審查。

## 公開入口

| 檔案 | 現有匯出 | 語意 |
| --- | --- | --- |
| [identity/principal.ts](identity/principal.ts) | Principal | 已驗證主體的表示；subject 為現行 Firebase UID |
| [operation/contract.ts](operation/contract.ts) | OperationContract、OperationDispatch | 通用操作契約及已發布分派形狀 |
| [resource/input.ts](resource/input.ts) | publicSearch、isResourceField、resourceFieldSchema、resourceFields、expectedActor | 共用欄位、搜尋與會話一致性輸入解析 |
| [resource/scope.ts](resource/scope.ts) | resourceKinds、ResourceScope | 既有共同資源範圍詞彙 |
| [transaction/scope.ts](transaction/scope.ts) | transactionScopeBrand、TransactionScope | 不含 Firestore 實作的交易範圍協定 |

authorization、command、event、query 目前沒有 API。依現有具名檔案使用公開能力，不新增根層 barrel 暴露全部構件。新增匯出須核對消費者與相容性；具名業務 operation schema、ID、HTTP metadata 歸來源 Context 的 contracts/operations/，詳細操作規則見 [Operation Contract](operation/README.md)。

## 命名規範

目錄與檔案採 kebab-case，型別與介面採 PascalCase，函式與值採 camelCase；命名反映協定責任，不使用 generic、common、helper 等模糊能力名稱。沿用 Principal、Subject、Actor、ResourceScope、TransactionScope、OperationContract 的既有語意；不因統一命名而改動已發布的 Operation ID 或傳輸格式。具體業務詞彙依來源 Context 的 language.md。

## 協定狀態與一致性管理

Core 不持有應用程式狀態、快取、Session、交易執行或事件投遞紀錄。各協定只描述責任邊界。

| 協定 | 實際狀態或行為所有者 |
| --- | --- |
| Principal | 服務端認證機制建立可信身分；Account 管理帳戶事實，IAM 依可信 Principal 授權 |
| ResourceScope | 來源 Context 解析實際歸屬、狀態與授權 |
| OperationContract | 來源 Context 維護具名操作；Routes 驗證傳輸，Bootstrap 組裝 |
| TransactionScope | Bootstrap 接線，技術 Adapter 管理交易，來源 Context 維護業務不變量 |
| Command / Query / Event | 具名用例與事件由來源 Context 管理，技術投遞由 Infrastructure 管理 |

TransactionScope 的品牌型別只表達範圍，不證明交易已提交或具原子性；實際交易及回滾由整合測試驗證。禁止在 Core 建立全域 mutable registry、快取、Bus 實例或服務定位器。

## 共用身分與資源（Shared Kernel）

Principal 是已驗證身分的表示，並非執行驗證的函式；TypeScript 型別本身不能證明來源可信。expectedActor 只解析 expectedSubject，必須由正式服務端入口與已驗證 Principal 比對，不得將它視為登入或授權。isResourceField、resourceFieldSchema 與 resourceFields 僅驗證欄位格式；publicSearch 只依指定欄位解析查詢值，不授予資源存取權。

現有 resourceKinds 包含 User、Enterprise、Organization、Team、Repository，屬具體產品共用詞彙，不是完全中立的技術抽象。本文件將 resource/scope.ts 列為既有 Shared Kernel 候選／受控例外，不自行搬移或重新指定業務所有權。新增或變更種類前，MUST 盤點實際消費者、核對來源 Context（包含 Account、IAM、Repository 等實際相關者）的章程與具名跨域契約、驗證相容性與授權語意，並記錄共同治理決策。資源種類的清單不代表完整產品資源清冊，也不得自行擴充以涵蓋所有業務實體。

## 錯誤處理

Core 現有格式解析器的錯誤表示輸入不合法，不代表身分驗證失敗或業務拒絕。維持既有例外與 schema 行為；來源 Context 定義業務拒絕，Routes 映射 HTTP/RPC 回應，App feedback 呈現結果。未經實際共用需求與准入審查，不建立全域錯誤階層、Result wrapper 或重複驗證框架。Operation 的既有錯誤及輸出驗證依 [Operation Contract](operation/README.md) 與[全庫規則](../../AGENTS.md)。

## 開發範例

| 需求 | 安置 |
| --- | --- |
| 共用已驗證主體表示 | core/identity/principal.ts |
| HTTP/RPC 共用契約形狀 | core/operation/contract.ts |
| 建立 Issue 的輸入輸出 schema | contexts/repository/contracts/operations/ |
| 建立 Issue 的業務命令 | contexts/repository/application/ |
| IssueClosed 領域與整合事件 | 來源 Repository 的 Domain／公開事件契約 |
| 角色政策或資源授權 | IAM 與來源 Context |
| LINE Token 驗證 | infrastructure/integrations/line/authentication/ |
| Firebase Transaction 執行 | Infrastructure；Bootstrap 組裝交易 |
| 多個 Context 使用的交易範圍型別 | core/transaction/scope.ts |
| 前端 Query Keys 與錯誤回饋 | 來源 App Feature、app/feedback/ |

上述安置描述責任，不要求建立新檔案或宣告未實作能力已完成。使用既有協定優先於新增通用抽象。

## 機械化驗收

| 檢查 | 通過條件 |
| --- | --- |
| pnpm check:architecture | Core 無反向匯入、越界依賴或循環；預留能力的指令覆蓋符合現行規範 |
| pnpm typecheck | 共用型別、公開契約及實際消費者型別一致 |
| pnpm check:contracts | 涉及 Operation 時，具名 ID、傳輸與契約接線符合清冊 |
| 純函式 / 契約測試 | 格式、邊界、非法輸入與既有相容行為 |
| 受影響 Context 行為測試 | 共同語意、身分與授權結果不因抽取而改變 |
| 交易及事件整合測試 | 涉及相關協定時驗證提交、回滾、重送與資料所有權 |
| pnpm build、pnpm check:bundle | 新增瀏覽器可達依賴時驗證正式建置與隔離 |

AST 只能驗證可辨識的依賴結構，不能單獨證明共同語意、純度、授權與交易正確性。另以來源審查及實際消費者測試核對；新增目標規則需同步檢查現有檢查器覆蓋，不宣稱文件更新等同已通過驗收。

## 驗收

依 [pnpm 驗收指南](../../docs/development/pnpm.md#驗收入口) 選擇架構、型別與受影響契約測試。Operation 變更驗證 check:contracts（已跑 check:architecture 不重複），交易、授權及身分變更依正式入口及整合測試驗收，必要時執行 pnpm verify:full。開發前查閱目標能力的 AGENTS.md，操作契約另讀 [Operation Contract](operation/README.md)。現行規範與 V2 目標不同時，先記錄差異並同步修正相關規範與驗收，不自行擴大匯入權限。
