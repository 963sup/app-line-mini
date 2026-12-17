# TanStack Start 架構

**先確定事實的所有者，再決定依賴方向。** 讀取時找出誰能決定可見範圍。寫入時列出哪些結果必須一起成立。從[整體依賴圖](#整體依賴圖)找入口，用[跨邊界依賴矩陣](#跨邊界依賴矩陣)核對匯入，最後按[執行流程](#執行流程)驗證結果。

## 現行架構基準

系統採模組化單體。DDD 依業務語言與不變量劃分 Context，Ports and Adapters 隔開業務決策與技術實作，CQRS 區分查詢與命令，Thin Core 只承載已有共同語意與消費者的純協定。這些選擇不要求拆服務、分資料庫或為每個用例建立一套目錄。

| 先決定       | 判準                                           | 最小實作                                                      |
| ------------ | ---------------------------------------------- | ------------------------------------------------------------- |
| 事實歸誰     | 誰能裁定狀態轉移、版本與揭露資格               | 在來源 Context 維護規則。清單、搜尋、洞察與快取只持有衍生結果 |
| 成功代表什麼 | 哪些異動缺一不可，哪些效果可稍後完成           | 不可分割的異動用一次交易。需要獨立反應時才登記待投遞工作      |
| 誰需要能力   | 消費者真正需要哪些輸入、結果與失敗語意         | 先找既有具名操作。需隔離 I/O 或其他來源時由消費者定義 Port    |
| 哪裡能執行   | 何處能驗證身分、取得憑證、接觸資料             | 服務端驗權，瀏覽器只取得獲准的結果與公開設定                  |
| 如何證明     | 錯誤匯入、撤權、競爭與重送各會產生什麼可見結果 | 用依賴圖查結構，以正式入口驗證拒絕、提交與重讀                |

### 治理作用域與業務能力

[治理作用域](../../src/contexts/domain-map.md#resource-scope-與-business-capability)定位資源與歸屬。[來源章程](../../src/contexts/README.md#領域文件閱讀索引)決定業務語意與交付範圍。Account 持有帳戶、成員關係與直接 Owner，Relationship 提供純關係、角色及權限模型，IAM 協調資格決策與邀請核銷，來源 Context 再依當前資源與政策決定允許的轉移或揭露。跨資源關係需分別查核兩端。

例如，Project 的 Item 表示收錄，Repository 的 Issue 表示工作。草稿轉正時保留 Item ID，建立 Issue 與更新收錄必須一起成功。兩端各自維護規則，透過同一交易協作。[轉正契約](../../src/contexts/project/contracts/operations/project-item/convert-draft-issue.contract.ts) · [交易實例](#共同交易)

## 靜態依賴

### 整體依賴圖

**箭頭從匯入者指向被匯入的模組。** 下列視圖合起來是一張總圖。每個正式模組只屬於一個節點，每條跨組直接匯入關係只畫一次，包含型別與轉匯出。同名節點在各視圖代表同一組模組。節點內的匯入與逐檔證據見[完整匯入清單](#變更與驗收)。

[架構檢查](../../tests/architecture/context-boundaries.ts)分別比對總圖、轉正範例選取的模組與各 Context 的直接匯入。兩組間首次出現直接匯入或最後一條匯入消失時，圖與程式須一起更新。分組只描述實際依賴，准入仍依[跨邊界依賴矩陣](#跨邊界依賴矩陣)與[來源規則](../../src/README.md)判定。

**框架與畫面組合**

框架掛載入口與路由樹。Page 和 Layout 負責配置頁面，Widget 組合互動，Workflow 協調步驟，Feature 提供操作。

<a id="diagram-01"></a>

```mermaid
flowchart TD
  Entry["框架入口 · start 與 server"]
  Router["Router"] --> Tree["框架產生的路由樹"]
  Router --> Presentation["App · Feedback 與 i18n"]
  Tree --> Root["共用根路由"]
  Tree --> App["App · Page 與 Layout"]
  Tree --> HTTP["HTTP · routes/api"]
  Root --> App
  App --> Widget["App · Widget"]
  App --> Flow["App · Workflow"]
  App --> Feature["App · Feature"]
  Widget --> Flow
  Widget --> Feature
  Flow --> Feature
  Flow --> Query["App · Query"]
  Feature --> Query
```

**畫面共用的契約與呈現**

各組合層都可取用所需的客戶端契約。Feature 按操作需要使用瀏覽器能力、平台格式與遠端呼叫，見下一個視圖。

<a id="diagram-02"></a>

```mermaid
flowchart TD
  App["App · Page 與 Layout"] --> CT["Contexts · 其他公開契約"]
  Widget["App · Widget"] --> CT
  Flow["App · Workflow"] --> CT
  Feature["App · Feature"] --> CT
  App --> Presentation["App · Feedback 與 i18n"]
  Widget --> Presentation
  Flow --> Presentation
  Feature --> Presentation
  App --> UI["shadcn · UI 原語"]
  Widget --> UI
  Flow --> UI
  Feature --> UI
  Presentation --> UI
```

**客戶端與傳輸入口**

兩個父路由直接查詢 RPC。HTTP 與 RPC 以具名操作契約驗證輸入輸出，並經組裝根取得用例。

<a id="diagram-03"></a>

```mermaid
flowchart TD
  App["App · Page 與 Layout"] --> RPC["RPC · routes/functions"]
  Feature["App · Feature"] --> RPC
  Feature --> Browser["Infrastructure · Browser Adapter"]
  Feature --> Platform["Infrastructure · 平台整合"]
  HTTP["HTTP · routes/api"] --> Boot["Bootstrap · 組裝根"]
  HTTP --> CT["Contexts · 其他公開契約"]
  HTTP --> Core["Core · 純協定"]
  HTTP --> Transport["Infrastructure · HTTP 機制"]
  RPC --> Boot
  RPC --> CT
  RPC --> Core
  RPC --> Transport
  RPC -->|Rich Menu 驗證| Platform
```

**服務端接線與資料存取**

組裝根選擇實作。具名操作由來源用例協調。服務端 Adapter 依賴公開的 Port 與資料契約，持久化端可在交易內對最新事實套用來源公開的純規則。傳輸工具負責讀取受限大小的請求及處理上游回應。

<a id="diagram-04"></a>

```mermaid
flowchart TD
  Boot["Bootstrap · 組裝根"] --> Use["Contexts · 公開用例"]
  Boot --> CT["Contexts · 其他公開契約"]
  Boot --> Inbound["Adapters · 入站"]
  Boot --> Outbound["Adapters · 出站"]
  Inbound --> CT
  Outbound --> CT
  Inbound --> Core["Core · 純協定"]
  Boot --> Server["Infrastructure · 服務端 Adapter"]
  Boot --> Transport["Infrastructure · HTTP 機制"]
  Boot --> Core["Core · 純協定"]
  Boot --> Env["Environments · 設定"]
  Server --> CT
  Server --> Transport
  Server --> Core
  Server --> Env
  Transport --> Core
```

**領域規則與用例**

公開用例與其他契約分開列出。用例和 Port 會引用已登記的契約。不同模組合併為一個節點時，雙向箭頭仍須回到檔案層驗證有無循環。

<a id="diagram-05"></a>

```mermaid
flowchart TD
  Use["Contexts · 公開用例"] --> Cases["Application · 用例與服務"]
  Use --> Ports["Application · Port"]
  Use --> Domain["Domain · 來源規則"]
  Use --> CT["Contexts · 其他公開契約"]
  Cases --> Ports
  Cases --> Domain
  Cases --> CT
  Cases --> Core["Core · 純協定"]
  Ports --> Domain
  Ports --> CT
  Ports --> Core
  CT --> Ports
  CT --> Domain
  CT --> Core
  Domain --> Core
  Domain -->|資源純契約| CT
```

**平台整合與執行環境**

整合目錄內的格式、設定和轉匯出分屬不同檔案。瀏覽器與服務端只能載入符合各自執行環境的子集。

<a id="diagram-06"></a>

```mermaid
flowchart TD
  Boot["Bootstrap · 組裝根"] --> Platform["Infrastructure · 平台整合"]
  Server["Infrastructure · 服務端 Adapter"] --> Platform
  Browser["Infrastructure · Browser Adapter"] --> Platform
  Browser --> Core["Core · 純協定"]
  Browser -->|僅公開值| Env["Environments · 設定"]
  Platform -->|瀏覽器轉匯出| Browser
  Platform --> CT["Contexts · 其他公開契約"]
  Platform --> Core
  Platform --> Env
```

- **節點與執行環境**。Start 和 Server 由框架掛載，外部套件與產生的語系檔不列入此圖。平台整合節點收錄整合目錄中未以 `.browser.ts` 或 `.server.ts` 結尾的模組，例如 LINE 分享與 Rich Menu 格式。檔名與分組不代表瀏覽器可用。架構檢查從瀏覽器入口與服務端模組分別追蹤執行期匯入，禁止透過共用模組間接載入另一端的實作。瀏覽器追蹤在框架轉換的 RPC 入口停止。
- **網址與程式碼**。頁面路由由 `app/pages` 與 `app/layouts` 宣告。路由樹掛載共用根、頁面、版型與 HTTP 路由。RPC 由框架轉為遠端呼叫，不掛入頁面路由樹。
- **畫面與操作**。Widget 組合畫面，Workflow 協調跨能力步驟，兩者皆由 Feature 存取來源。以工序模板為例，Feature 提交檔案，RPC 驗證上傳，Bootstrap 綁定主體與辨識服務，Resource 協調檔案擷取，技術 Adapter 驗證候選格式。辨識不會寫入個人模板庫。
- **匯入與請求**。Feature 可匯入具名 Server Function，也可依已發布的 HTTP 契約送請求。例如[公告操作](../../src/app/features/content/announcement/operation.ts)匯入輸入輸出契約，以 `fetch` 呼叫網址，沒有匯入 HTTP Handler。
- **契約與實作**。Bootstrap 同時看得見用例和 Adapter，負責接線。用例執行時可呼叫注入的 Adapter，原始碼仍只依賴所需的 Port。總圖將用例入口獨立列出，其餘公開契約合併表示。

### 閱讀方式與規範效力

本節定義依賴邊界。[相依規則](../../.dependency-cruiser.mjs)檢查解析後的路徑，[架構檢查](../../tests/architecture/architecture.ts)補足原始語法、跨域登記、執行環境與載入限制。新增匯入須同時符合矩陣、當地規則及來源公開契約。既有引用是實作證據，不能據此擴大准入。

| 讀圖問題         | 應查的證據                                               | 容易誤判的情形                                                         |
| ---------------- | -------------------------------------------------------- | ---------------------------------------------------------------------- |
| 原始碼依賴誰     | 靜態匯入、型別匯入、再匯出與可解析的動態匯入             | `import type` 不產生執行碼，仍會建立契約依賴                           |
| 啟動時載入什麼   | 從指定入口追蹤靜態執行期依賴，再查正式 Bundle 與網路請求 | 動態匯入可延後載入，仍須遵守分層規則。RPC 在傳輸邊界停止追蹤服務端實作 |
| 誰呼叫誰、誰提交 | 具名接線、交易、訂閱與[行為測試](#變更與驗收)            | 跨域呼叫可以透過 Port 完成。事件投遞可以與型別匯入反向                 |

### 權責與驗收

[四域決策](../architecture/adr/0001-context-boundaries.md)界定所有權。[總圖](#整體依賴圖)與[直接匯入圖](#context-內部構件與跨域協作)描述現況，由架構檢查比對原始碼。[准入矩陣](#跨邊界依賴矩陣)與 [dependency-cruiser](../../.dependency-cruiser.mjs) 限制預期方向。同層仍受私有模組、入口和循環檢查約束。准許但未使用的方向沒有新增依賴的必要。

| 來源與能力                                                              | 聚合與共同提交                                                | 消費者與拒絕條件                                                 | 權威資料及實作                                                                                                                         |
| ----------------------------------------------------------------------- | ------------------------------------------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| [IAM](../../src/contexts/iam/ports.md) 帳戶、關係、資格                 | 帳戶名冊、直接 Owner 與版本。邀請核銷與授權同時成立           | 其他三域重驗當前資格。拒絕錯置帳戶與已撤銷身分                   | [集合](../../src/contexts/iam/firestore-collections.json) · [持久化](../../src/infrastructure/persistence/iam/firestore)               |
| [Repository](../../src/contexts/repository/ports.md) 協作、Content      | 庫與 Issue 各有生命週期。來源異動及必要的待送事件同時提交     | Project 重讀可見 Issue。收件與重送按當前讀權、版本及撤回狀態判斷 | [集合](../../src/contexts/repository/firestore-collections.json) · [持久化](../../src/infrastructure/persistence/repository/firestore) |
| [Project](../../src/contexts/project/ports.md) 計畫與收錄               | Project 管欄位，Item 管值。轉正時連結、Issue 與 Item 共同提交 | 讀取須核對來源。移除收錄保留來源，競爭轉正僅建立一次             | [集合](../../src/contexts/project/firestore-collections.json) · [持久化](../../src/infrastructure/persistence/project/firestore)       |
| [Resource](../../src/contexts/resource/ports.md) 人力、財務、實體、資訊 | 分別維護出勤配對、預算帳本、排他預約、固定版次                | 使用方按用途核對承諾及來源。費用與收據共同回滾，引用不授予讀權   | [集合](../../src/contexts/resource/firestore-collections.json) · [持久化](../../src/infrastructure/persistence/resource/firestore)     |

**執行與資料流**　外部 LINE、Telegram 或瀏覽器送入協定資料。Inbound Adapter 驗簽、解析並映射身分證據，經已組裝的 Inbound Port 呼叫 Application。Domain 依來源事實裁定合法轉移。Application 呼叫消費端的 Outbound Port，技術實作回傳事實或結果。程式匯入由實作指向契約，資料回傳不授予反向匯入權。渠道是否啟用另依正式入口核對。

**失敗與撤權**　來源在提交前重驗 Principal、授權及版本。衝突重試取得新 Scope，拒絕時不產生成功副作用。必要待送工作與來源同提交，提交後才呼叫外部服務。結果未知時先核對回執與冪等鍵。重送前查當前資格。UI 依 Viewer 失效並重讀，Query 不延續舊權限。

**判定方式**　[架構測試](../../tests/architecture/README.md)驗證匯入、技術洩漏、規則鏈、圖與文件。[整合測試](../../tests/integration/README.md)經正式入口驗證授權、競爭、回滾與重送。審查者逐一追查誰定義拒絕、誰寫入、誰可重播及寫入後再讀結果。無法由靜態檢查證明的差異記入[遷移缺口](refactoring.md#尚未完成)。

### 跨邊界依賴矩陣

以下路徑相對於 `src/`。先按匯入者所在位置找允許的目標，再核對[公開契約](#context-公開契約與依賴反轉)及[呈現層細則](#職責與驗收矩陣)。同一責任內可組合私有模組。跨邊界只開放列明的具名用途，未列出的方向不得新增。外部套件另受[執行環境](#外部-sdk-套件)限制。

| 匯入來源                                             | 可使用的公開面                                                                                                              | 邊界                                                                                                                                  |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| [框架入口](../../src/README.md)與生成樹              | `router.tsx` 使用路由樹及錯誤呈現，`start.ts` 接請求中介層，`server.ts` 接服務端與語系。生成樹匯入根、頁面、版型與 API 路由 | 手寫模組不得成環。生成樹對 Router、Start 的型別擴充依既有窄例外處理                                                                   |
| [共用根](../../src/routes/__root.tsx)                | 具名 Page、Layout、Feature、shadcn、樣式、語系與客戶端契約                                                                  | 僅接框架殼層，不承擔傳輸處理                                                                                                          |
| [App](../../src/app/README.md)                       | 依[UI 職責矩陣](#職責與驗收矩陣)組合畫面。Feature 可用客戶端契約、具名 RPC、已採用的瀏覽器安全傳輸契約與 Browser Adapter    | 禁止匯入 `routes/api`、Bootstrap、特權設定或服務端實作。父路由 Loader 例外限指定查詢                                                  |
| [RPC 與 HTTP](../../src/routes/README.md)            | Bootstrap 身分入口與具名操作、來源操作契約、必要的客戶端映射、Core、HTTP 機制與傳輸所需的具名設定或平台介面                 | 負責驗證、映射、呼叫具名操作與回應。模型服務由 Bootstrap 接入，傳輸不得直接匯入 OpenAI Adapter。不可依賴 App 或以傳輸分支定義業務政策 |
| [Bootstrap](../../src/bootstrap/README.md)           | Context 公開用例、Port、Adapter、Infrastructure 服務端入口、Core 與具名設定                                                 | 只注入來源能力與當次 Scope。禁止直接執行 Domain、分派業務結果或透過回呼解包交易                                                       |
| [Contexts](../../src/contexts/README.md)             | 本域構件、Core 與逐一登記的其他 Context 公開契約                                                                            | 禁止反向依賴 App、Routes、Bootstrap、Infrastructure、環境、框架或平台 SDK                                                             |
| [Adapters](../../src/adapters/README.md)             | 同方向模組、Core 與允許的 Context 公開契約。Routes 可使用 in，Bootstrap 可組裝兩側                                          | 禁止跨方向、直接依賴來源用例實作、Infrastructure 或平台 SDK。入站不可引用持久化契約。現行平台入口保留至各能力完成遷移                 |
| [Infrastructure](../../src/infrastructure/README.md) | Context 公開 Port、資料與事件契約，Core、對應環境與必要的技術模組                                                           | 執行器管理交易生命週期，持久化 Adapter 解包。不匯入來源用例入口、Bootstrap、Routes 或 App，不代替來源決策                             |
| [Core](../../src/core/README.md)                     | 本層純協定。外部僅准 `resource/input.ts` 的 Valibot 純驗證                                                                  | 不承擔業務模型、平台 I/O、環境讀取或共用可變狀態                                                                                      |
| [Environments](../../src/environments/README.md)     | 本層與必要設定工具。分開公開值、共享解析及服務端必填值                                                                      | 不建立 SDK Client 或執行業務操作                                                                                                      |
| [shadcn](../../src/shadcn/README.md)                 | 本層與必要的 UI 套件                                                                                                        | 不依賴 App、路由、Context、平台 SDK 或業務文案                                                                                        |

傳輸層從 [`bootstrap/index.server.ts`](../../src/bootstrap/index.server.ts) 取得 `withPrincipal` 與必要型別。靜態操作匯入使用 [`bootstrap/operations/<group>/index.server.ts`](../../src/bootstrap/operations/README.md)，每個入口只再匯出本組能力。Session、Token 與選單渲染保留具名延遲載入。位置變更須維持公開識別、URL、方法與回應契約。

### Context 公開契約與依賴反轉

**消費者定義需求，來源定義事實，Adapter 實作需求，Bootstrap 選擇實作。** 公開入口只暴露實際消費者所需的內容。不建立全域轉匯出，也不要求每個 Context 備齊所有入口。

| `contexts/<context>/contracts/` | 內容                                                                     | 消費者與限制                                                                                         |
| ------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `client.ts`                     | 瀏覽器安全的型別、Schema 與純模型                                        | App 及必要的傳輸映射。不可帶入特權程式                                                               |
| `operations/`                   | 單一意圖的 Operation ID、輸入輸出 Schema、驗證要求及適用的 HTTP metadata | RPC、HTTP 入站 Adapter。既有 Feature 與 Bootstrap 只按需取用傳輸型別或 Schema                        |
| `application.ts`                | 本域具名用例與組裝所需型別                                               | Bootstrap。禁止 Adapter 或瀏覽器直接取用                                                             |
| `persistence.ts`                | Port、資料協定與必要的純不變量                                           | 資料 Adapter 與 Bootstrap。不可回匯 Adapter                                                          |
| `index.ts`                      | 跨域型別、純政策及整合事件                                               | 登記的其他 Context。Bootstrap 與 Infrastructure 依具名接線取用必要純契約。App 與 Routes 不匯入此入口 |

其餘契約檔案供本域契約組裝。其他模組透過上表入口取用，例如簽到與簽退型別由 Repository 的 `index.ts` 匯出。

#### Bridge、Inbound Port 與 Outbound Port

DDD 以業務語意、唯一事實所有者、生命週期與不變量劃分 Context；Ports and Adapters 以系統控制流、靜態依賴反轉及信任邊界分隔內外部。Bridge 是連接方式，不是額外的領域層。命令名稱、LINE 群組、外部渠道、Operation ID 前綴、路由或 Adapter 都不能單獨作為新增 Context 或 Domain Module 的理由。

| 邊界                                     | 責任                                                                                    | 不能取得的責任                                                                         |
| ---------------------------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Inbound Adapter                          | 驗簽、解碼、協定輸入及輸出映射，從經驗證的證據解析具名意圖並呼叫 Inbound Port           | 來源授權、業務轉移、來源資料寫入                                                       |
| Inbound Port（具名 Operation／Use Case） | 來源定義可接受的意圖、主體、輸入、輸出、拒絕及一致性；重用現有公開用例與契約            | 不暴露 Request、Webhook、reply token、SDK、DB 或 Transaction；不因新渠道再建同語意入口 |
| Domain／Application                      | 領域裁定不變量與合法狀態，Application 協調用例、來源能力與所需 Outbound Port            | 不匯入或依賴具體 Adapter、Bootstrap、SDK                                               |
| Outbound Port                            | 消費者定義最小所需的讀取、寫入、其他來源操作或派送能力及其錯誤、原子性、重送語意        | 不取得提供方事實所有權，不把技術句柄或可任意存取的通用 CRUD 暴露給用例                 |
| Outbound Adapter／Integration            | 實作 Port、對應技術協定及持久化，依來源純規則維護條件寫入與共同交易、提交後執行外部效果 | 不自行裁定新的業務政策、源事實或授權；供應商接受不是業務成功或已送達                   |
| Bootstrap                                | 將已驗證 Principal、具名用例及 Port 實作組裝於同一合適的 Scope，接入事件與回應 Adapter  | 不處理原生資料庫句柄、重建授權決策、擁有跨域 CRUD 或另開交易                           |

Inbound／Outbound 指用例相對的控制流而非資料流或匯入箭頭；入站資料可產生出站回應，同一 LINE 平台同時具備入站 Adapter 與出站 Adapter。靜態依賴仍依上方矩陣：Adapter 依賴消費端公開契約，Bootstrap 知道兩端，Application 不知道 Provider。已有具名用例或單一用例所需的 typed callbacks 已能表達 Port 時，不另外建立空殼 Bridge、LinePort、Interaction Context、Router 或 Service Locator。

外部識別的語法轉換、驗簽、憑證、技術端點與傳輸格式屬 Integration；若綁定包含可被授權、拒絕、異動、撤銷或保存歷史的業務事實，由既有來源章程定義其生命週期與一致性，Persistence Adapter 實作，不能把業務綁定降格為純路由表。LINE Group Binding 以[現行權責及橋接矩陣](../design/line/group/interaction.md#責任與資料所有權)為例；其 Operation ID 不代表有獨立 Interaction Context。

LINE Messaging API／MINI App 與 Telegram Bot API／Mini Apps 是外部入口。Inbound Adapter 依各自協定驗證來源、解析 Postback 或 Callback Query、轉換意圖，並透過可信身分映射取得 Principal。Inbound Port 只接受來源定義的操作資料。Outbound Port 由消費方依實際需要定義，LINE 或 Telegram Integration Adapter 負責供應商傳輸，Firestore Persistence Adapter 負責資料讀寫。既有 Telegram Webhook 僅處理私人 /ping，Callback Query 與 Telegram Mini Apps 的描述只界定未來接入責任。

#### Context 構件安置

按事實所有者與不變量定位 Domain；協調授權與共同交易置於來源 Application，用例所需讀取留於其內部或由實際消費者決定最小 Port／公開契約，協定格式由 Adapter 負責。遷移入口先核對操作者、資源、授權、交易及輸出，再同步[操作契約與清冊](operations.md)。比對移動前後依賴時用[有向架構視圖](tooling/graphify.md#有向業務架構視圖)回查符號、集合所有權及 SDK 呼叫，按[影響範圍](workflow/pnpm.md#按變更選擇)選測。

#### Context 內部依賴

下圖沿 Project 草稿轉正的實際模組追蹤匯入。用例與持久化 Adapter 都依賴定義 `Conversion` Port 的模組。圖中的型別邊也遵循匯入方向。

<a id="diagram-07"></a>

```mermaid
flowchart TD
  Op["Bootstrap · 轉正操作"] --> Use["contracts/application.ts"]
  Use --> App["Application · convertDraftIssue"]
  App -->|型別| Port["Project · Conversion Port"]
  Use -->|轉出意圖型別| Port
  Op --> Bind["Bootstrap · Project 依賴提供者"]
  Bind -->|注入交易內用例| Use
  Bind --> Store["Project Adapter"]
  Store -->|純規則與型別| Data["contracts/persistence.ts"]
  Data -->|型別| Port
  Bind --> Repo["Bootstrap · Repository 協作入口"]
  Op --> Access["Bootstrap · Repository 存取查核"]
```

[轉正操作](../../src/bootstrap/operations/project/project-item/convert-draft-issue.server.ts)將 [Project Adapter](../../src/infrastructure/persistence/project/firestore/project.server.ts) 提供的轉正函式交給[用例](../../src/contexts/project/application/commands/project-item/convert-draft-issue.ts)。[依賴提供者](../../src/bootstrap/dependencies/project/firestore/project.server.ts)注入 Application 的轉正與分頁投影函式，以及 Repository 的建立與查核能力。Adapter 在同一次嘗試提供資料與條件寫入，Project 決定重送、繫結與揭露。轉正用例依賴本域的 [Conversion Port](../../src/contexts/project/application/ports/out/project-item/convert-draft-issue.ts)。

| 本域構件             | 允許依賴及責任                                                                                                                                     |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `domain/`            | 自身領域模型、Core 純機制及已准入的跨域純契約。維護不變量與內部 Domain Event，不回匯 Application、Port 實作或 I/O                                  |
| `application/`       | 本域 Domain、所需 Port、Core、必要的純契約與已登記的跨域公開面。協調 Command、Query、Event Handler。本域型別優先引用定義處，避免經公開入口繞回本域 |
| `application/ports/` | 只表達消費端需要的能力、必要領域型別與資料契約。不得依賴具體實作或回匯呼叫端用例                                                                   |
| `contracts/`         | 按上表分流。純契約不可轉出私有用例、技術實作或憑證。跨域整合事件由發布者公開                                                                       |

只有 `contracts/application.ts` 可將用例接至 Bootstrap。其他契約和 Port 即使只需要型別，也不可經再匯出或本域服務反向依賴用例。傳輸和用例共用的命令放在 `application/ports/in/`，由 Adapter 實作的資料能力放在 `application/ports/out/`。僅供單一用例使用的型別留在用例旁，無須建立空殼介面。

### Context 內部構件與跨域協作

[Context Map](../../src/contexts/domain-map.md#context-map上下文關係)描述誰提供與消費業務能力。[直接匯入登記](../../src/contexts/context-mapping.json)只記錄「消費檔案 → 目標 Context」。前者從提供方看能力流向，後者從消費方查匯入方向。

<a id="diagram-08"></a>

```mermaid
flowchart TD
  Repository -->|關係、角色與帳戶契約| IAM
  Repository -->|活動與資訊公開契約| Resource
  Resource -->|群組綁定| IAM
  Project --> IAM
  Project -->|Issue 讀取契約| Repository
```

架構檢查將直接匯入按 Context 合併，逐一比對上圖的節點與有向邊。每行使用一個 Context 名稱或一條直接匯入邊，可在箭頭後標示用途。Repository 的 Content 使用 Resource 固定版次型別。預算、核銷與 Points 帳本已內聚於 [Resource.Financial](../../src/contexts/resource/domain/financial/model.md)，各自的授權、帳本不變量和原交易仍保留。Repository 發出簽退事實，由 Resource.Financial 的具名事件用例消費，Bootstrap 注入原 Finance 交易依賴。Project 從 Repository 公開契約取得 Issue 結案原因及可見來源欄位，收錄、封存和視圖仍由 Project 決定。草稿轉正的執行期接線見上圖。

- 跨 Context 直接匯入須經來源的 `contracts/index.ts` 並逐檔登記。刪除最後一處引用時同步移除該筆登記。圖中的同一條邊不授權其他檔案照用。
- 同時檢查模組與 Context 兩層無環。IAM 內的 Relationship 提供純模型。Account 在域內直接使用，Repository 透過 IAM 的公開契約使用。Repository 內的 Content 保留公告、對話與來源確認規則。既有 account.* 和 content.* 操作識別碼及傳輸路徑保持相容。
- 不可直接取用他域私有 Domain、Application、Port 實作或資料集合。執行期的回呼與事件投遞另查回授循環、部分成功及重送，不能由靜態圖推斷。

## 領域模組

[Domain Module Map](../../src/contexts/domain-map.md#domain-module-map)按能力與不變量索引模型。模組由業務語言與生命週期劃分，交易由競爭與共同提交條件決定，集合依資料所有者與存取需求配置。三者不必一一對應。候選模組及部署構想不會改變現行所有權。

### 領域模組的開發基線

| 需求               | 先沿用的決策                                                                                                         | 需要另行設計的條件                                                                                                                                |
| ------------------ | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 新操作或新入口     | 先依[正式操作清冊](operations.md#傳輸入口與意圖的雙向對照)找 Operation ID。同一意圖共用來源用例與授權                | 只有意圖、成功條件或失敗語意獨立時才新增操作。維持已發布 ID 與相容協定                                                                            |
| 共用資料形狀       | [Core](../../src/core/README.md#公開入口)提供 Principal、ResourceRef、游標、事件與交易協定。資料的實際含義由來源定義 | 多個實際消費者需要相同且穩定的純語意時才擴充 Core，並更新准入檢查與反例                                                                           |
| 跨域查詢與衍生檢視 | 帳戶目錄組合有界來源讀取，依當前觀看者與條件回傳覆蓋範圍及續頁。Saved View 套用時重查                                | 查詢成本達到[啟用條件](../design/collaboration/global-resource-views.md#交付順序與啟用條件)才增加可重建投影。投影不授權，不用一頁結果推論完整總量 |
| 獨立反應           | 先記錄已成立的來源事實。收件匣、提醒、派送分別判定資格與處理進度                                                     | 只有需要延後且不能遺失的效果才新增可靠投遞。必須同時成立的狀態留在原交易                                                                          |
| 新模組或 Context   | 先在既有事實所有者內安置具名能力，沿用其語言、政策與驗收                                                             | 同一詞彙需要不同模型且權責可獨立演進時，再依[演進決策](../../src/contexts/domain-map.md#evolution演進決策)評估邊界                                |

## UI 組合與責任

頁面要呈現多個來源時，先在 Page 組合公開能力。跨頁共用的顯示與接線可抽為 Widget。步驟需要處理部分成功、重試或跨域快取時，才抽為 Workflow。來源 Feature 持有單一能力的資料與互動。無法接受部分成功的操作必須交給服務端用例。

### 職責與驗收矩陣

| 位置                                                     | 責任與可用入口                                                                                               | 具體驗收                                                           |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| Page Route · `app/pages`、`app/layouts` 的 `*-route.tsx` | 宣告 URL、Search、只讀 Loader、BeforeLoad、Redirect、錯誤邊界與導航。以具名屬性、回呼、Link 和 Outlet 接畫面 | 直連、重載、返回與父子路由生命週期一致。重跑 Loader 不產生業務寫入 |
| Page · `app/pages`                                       | 組合 Layout、Widget、Workflow、Feature，接收路由資料與插槽                                                   | 不直接取得路由物件或執行傳輸。切換路徑後只顯示目前資源             |
| Layout · `app/layouts`                                   | 共用外框、導航、插槽與焦點，可用公開 Layout、Widget、Workflow、Feature                                       | 不匯入 Page。桌面與窄畫面皆可操作，父層更新保留正確內容範圍        |
| Widget · `app/widgets`                                   | 組合公開 Widget、Workflow、Feature，持有局部顯示狀態                                                         | 各來源分別呈現等待、拒絕與失敗。操作順序交給 Workflow              |
| Workflow · `app/workflows`                               | 組合公開 Workflow、Feature 與具名查詢鍵，協調跨域步驟與快取                                                  | 不反向依賴 Widget。中斷後重讀已提交結果，只重試未完成的意圖        |
| Query · `app/query`                                      | 僅供 Feature 與 Workflow 依指定查詢鍵合併重讀，取消寫入前的未完成讀取，略過已移除或替換的快取                | 不匯入專案其他模組。業務鍵、影響範圍及重讀時機由呼叫端決定         |
| Feature · `app/features`                                 | 同一 Feature 內管理表單、查詢、異動、草稿與來源快取。透過具名 RPC、HTTP 契約或 Browser Adapter 取用能力      | 不匯入其他 Feature 或上層組合。驗證成功、拒絕、重讀與身分切換      |
| UI 原語 · `shadcn`                                       | 用 props、事件與插槽提供無業務語意的通用互動                                                                 | 單獨驗證鍵盤、焦點、可存取性及窄畫面                               |

- App 各組合層可使用 shadcn、公開客戶端契約、`app/feedback` 與 `app/i18n` 的具名呈現工具。`app/styles` 管理全域樣式與設計變數。Widget、Workflow、Feature 不直接依賴 Router 或 Route 模組。
- 跨層使用 Feature 或其能力的公開入口。Widget、Workflow 的 `index.ts` 只具名再匯出本能力。Workflow 可匯入 Feature 公開的 `query-keys.ts`，該檔只可匯入型別。共享版型從具名 Layout、Entry、Context 及既有導航入口取用。
- Page、Layout、Widget、Workflow 不直接繞過 Feature 呼叫 RPC 或平台。工作區 Shell 的例外僅允許在登入範圍建立 QueryClient 並掛載 Provider。兩個父路由例外見下節。[UI 架構驗收](verification/ui-architecture.md)

### 頁面與導航

[Vite](../../vite.config.ts) 以 Virtual File Routes 掛載 Page、Layout 與 `/api`，排除 `handlers` 目錄。`routeTree.gen.ts` 由框架生成。[Start](../../src/start.ts) 為 Server Function 套用 CSRF 中介層。正式環境以 `migratedServerFunctionId` 保留既有 RPC 識別碼。搬移檔案時核對 Route ID、父層、網址及已發布的呼叫方式。

[Project 父路由](../../src/app/layouts/project/project-route.tsx)和 [Repository 父路由](../../src/app/layouts/repository/repository-route.tsx)的 Loader 各自只准呼叫本資源的 `read-public-container` 公開查詢。私人明細由已授權的 Feature 讀取。路徑檢查只能確認這兩組匯入，唯讀性需查實際用例。

#### 儲存庫設定的依賴路徑

[設定頁](../../src/app/pages/repository/repository-settings-route.tsx)以同一份[角色分頁清單](../../src/app/layouts/repository/settings-panels.ts)產生平面導航並檢查直連目標。每個獲准的入口只出現一次，不需展開。頁面只掛載選中的功能。網址中的 `panel` 識別分頁，無法授予操作權。

| 入口 | 既有 `panel` 值 | Feature 與來源責任                                                                                                                                                                    |
| ---- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 圍籬 | `geofence`      | [位置設定](../../src/app/features/repository/location/repository-address-settings.tsx)編輯打卡半徑，沿用已確認的中心                                                                  |
| 地址 | `address`       | 同一個 Feature 編輯地址與座標。兩頁共用 [Repository 位置契約](../../src/contexts/repository/CONTEXT.md#repository-location)與治理版本                                                 |
| 群組 | `integrations`  | [群組設定](../../src/app/features/interaction/group-binding/line-group-notifications.tsx)依資源載入多筆 LINE 綁定，由 [Account](../../src/contexts/iam/CONTEXT.md#渠道綁定與交互)管理 |

[位置寫入](../../src/app/features/repository/repository/write-repository.ts)與[群組綁定](../../src/routes/api/handlers/content/group-notifications.http.server.ts)分別經由 `/api/repository/manage` 和 `/api/line/group-notifications`。兩者都以 HTTP 請求跨越執行環境。頁面組合不新增跨域匯入，也不把兩個操作合併為一筆交易。

### 讀取、快取與重讀

Router 持有網址與搜尋參數。來源持有提交結果，Query 依身分、資源、資格世代與正規化條件共享讀取。切換或撤權時隔離舊查詢、延遲回應與暫態操作。錯誤、未知及截斷不可冒充已確認的空結果。

| 使用場景                                                         | 更新來源與生命週期                                                                                                                                                                                         |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Repository View](../design/repository/reactive-views/README.md) | 經 [`useRepository()`](../../src/app/features/repository/use-repository.ts) 觀察單筆與分頁結果、執行命令。同批次內，每個查詢鍵只刷新一次。最後一位有效讀者離開後停止發起讀取。重驗失敗遮蔽舊資料與管理資格 |
| 跨使用者的變更                                                   | 重新進頁、回到前景、重連或手動更新時依當下授權讀回。靜置頁面不保證即時收到變更。庫內受保護內容的顯示期限見[實作路徑](../design/repository/reactive-views/paths.md#目前實作)                                |
| [帳戶存取與個人成就](operations.md#firebase-用戶端協定)          | 帳戶存取訊號只提示重新驗權。個人成就依讀者訂閱本人集合。兩者各有獨立用途，不得擴展成 Repository 的前端或服務端 `onSnapshot`、固定輪詢或反覆長輪詢                                                          |

載入成本依啟動、工作階段、路由與互動逐層核對。檢查實際載入的模組、位元組與查詢數，不能只看 chunk 數量。[TanStack 資料流](stack/tanstack.md#原生資料流與生命週期) · [載入邊界](../../src/app/README.md#載入邊界)

## Infrastructure 技術實作

同一技術責任與生命週期可共用實作。技術模組驗證外部回應，依 Port 傳回結果，保留原始診斷並限制對外揭露。來源語意、拒絕條件與重送效果各自留在擁有者。

| [技術位置](../../src/infrastructure/README.md#職責矩陣) | 接合方式                                                                                                                                     | 保持分離的責任                                                   |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `http/`                                                 | 傳輸中介層、請求與回應處理                                                                                                                   | URL 與協定映射歸 Routes，平台重試條件歸 Integration              |
| `persistence/`                                          | 依資料所有者實作 Port，在授權的交易範圍內讀寫、轉換與持久化                                                                                  | 不開放他域集合。集合歸屬以來源 `firestore-collections.json` 為準 |
| `messaging/`                                            | Event Bus 管事件紀錄、待送與確認，Command Bus 管既有工作協調與租約                                                                           | 事件的意義與訂閱端效果由來源、消費者分別決定                     |
| `execution/`                                            | 只有 Bootstrap 服務端從 [`poll.server.ts`](../../src/infrastructure/execution/poll.server.ts) 注入具名工作與停止訊號，循序執行並排空當次工作 | 背景工作的排程不授權 UI 輪詢                                     |
| `integrations/`                                         | 封裝 SDK、平台協定、憑證、交易執行器與外部 I/O                                                                                               | 使用者資格、目標資源及業務政策留在用例                           |

### 外部 SDK 套件

[瀏覽器入口](../../src/infrastructure/index.browser.ts)與[服務端入口](../../src/infrastructure/index.server.ts)依執行環境分流。既有窄入口及延遲載入用來保護啟動成本。Bootstrap 從服務端入口取得共用 Firestore、交易範圍與 Unit of Work。技術層內部直接依賴需要的實作，避免回匯聚合入口。

| 執行位置  | 准入與限制                                                                                                                                                                                                                            |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 瀏覽器    | LINE MINI App 整合使用 `@line/liff`，Firebase Client 使用 Web SDK，地圖按需載入 Maps JavaScript API。設定限公開欄位。Rich Menu `grid.ts` 既有 Bot SDK 型別引用不得產生執行期載入                                                      |
| 服務端    | LINE Integration 使用 `@line/bot-sdk` 或具名 HTTP API，Telegram 使用 `grammy`，Firebase Admin 使用 `firebase-admin`。聯合身分另用 `google-auth-library` 與 `@vercel/oidc`。Persistence 與 Event Bus 按需使用 Firestore 技術型別與實作 |
| 平台 HTTP | CWA、Maps REST、OpenAI 與部分 LINE 操作由對應 Integration 處理憑證、回應、逾時及可安全重試的條件                                                                                                                                      |

瀏覽器不得載入服務端實作、Admin SDK、私密設定或憑證。LINE SDK 的直接引用限 LINE Integration，含型別、再匯出與延遲匯入。再以 Import Protection、正式 Bundle 和實際請求確認隔離。[平台能力與限制](../../src/infrastructure/integrations/README.md#能力矩陣)

## 執行流程

選擇協作方式時，先決定目前操作能否在另一個效果尚未完成時回報成功。

| 所需結果                         | 協作方式                                  | 失敗語意                                       |
| -------------------------------- | ----------------------------------------- | ---------------------------------------------- |
| 只需要來源定義的型別或純判定     | 使用已准入的純契約                        | 不產生遠端呼叫，也不取得資料存取權             |
| 立即取得其他來源的判定或操作結果 | [同步呼叫](#同步呼叫)                     | 依來源回傳的拒絕、衝突或未知結果決定是否繼續   |
| 任一方失敗都不能留下另一方的異動 | [共同交易](#共同交易)                     | 共同提交或全部回滾。不可由前端依序送出兩個命令 |
| 來源提交後由其他能力獨立反應     | [整合事件與可靠投遞](#整合事件與可靠投遞) | 來源事實保留，未完成的訂閱可重送               |
| 使用者可分步完成並處理部分成功   | [UI Workflow](#職責與驗收矩陣)            | 顯示各步驟的已確認結果，重讀後再決定重試       |

### 服務端 Query 與 Command

傳輸入口依[操作契約](../../src/core/operation/README.md)驗證輸入並核對身分要求。匿名查詢只開放契約明示的公開範圍。

<a id="diagram-09"></a>

```mermaid
flowchart TD
    A["入站 Adapter 驗證身分證據"] --> B["Bootstrap 注入 Principal 與來源能力"]
    B --> S{"來源用例核對主體、權限與狀態"}
    S -->|否| R["拒絕，不寫入異動或成功事件"]
    S -->|Query 通過| Q["限定可揭露的結果與涵蓋範圍"]
    S -->|Command 通過| C{"提交前重驗資格與版本"}
    C -->|未通過| R
    C -->|通過| W["依來源契約提交"]
    Q --> T["傳輸入口驗證輸出並映射回應"]
    W --> T
    R --> T
```

`Principal` 代表服務端驗證的身分，`Actor` 描述用例中執行操作的主體及其代表關係。傳輸中的 `subject` 或 `expectedSubject` 只核對會話，不能指定可信身分。操作的 authentication metadata 描述入口要求，資源授權仍由來源判定。既有 Valibot Schema、Standard Schema 介面與相容回應格式依[操作指南](operations.md)維護。

Query 不寫入業務事實。命令遇到衝突時依來源契約重讀，例如[邀請核銷](../../src/contexts/iam/model.md#邀請與核銷)有多種衝突狀態。逾時或回應遺失只表示結果未確認，需沿用意圖識別對帳，不能直接報成功或換新識別重送。

**定位與版次。** 先確認操作指向的紀錄。相同版次可出現在不同 ID、歸屬世代或群組來源。版本相同只表示可以接著檢查狀態轉移。凡要把整數版次加一，先用 [canAdvanceVersion](../../src/core/resource/version.ts) 確認能安全表示下一版，或驗證完整的新狀態。多筆聯動須一起通過。初版、原樣重送、歷史回執與拒絕結果由來源決定。例如積分授權可重送相同設定，費用審核結案後不再接受審核命令。

[費用清單](../../src/contexts/resource/application/queries/financial/read-expense-claims.ts)說明這些責任如何分工。Bootstrap 綁定當前組織資格、資料查詢與收據查核。Finance 決定哪些申報可見，並以同一個[獨立審核規則](../../src/contexts/resource/domain/financial/expense-claim.ts)供清單和命令使用。Feature 取用可審核狀態，命令在交易內重驗。資料層按掃描位置續頁，過濾後的空頁仍可有下一頁。

### 跨 Context 協作方式

#### 同步呼叫

消費方以 Port 表達需求。Bootstrap 注入提供方的公開用例或具名協作 Adapter。提供方依自己的授權規則與政策回傳可揭露的結果，消費方再做自身判定。若決策取決於可變的來源資格或版本，提交時須在同一交易範圍重驗。同步等待本身不保證原子性。

[群組工具接線](../../src/bootstrap/operations/line-messaging/conversation-tools.server.ts)由 Content 提供[已確認的來源](../../src/contexts/repository/domain/confirmed-item/confirmed-tools.ts)，Bootstrap 注入目的用例。Project 管理待辦，Content 管理行程、提醒與受限公告，Finance 管理報帳。跨域呼叫共用本次交易與來源定位，各目的端保留自己的狀態與授權。

#### 共同交易

[專案草稿轉正](../../src/contexts/project/tests/integration/project-item/convert-draft-issue.test.ts)是同一意圖、兩個事實所有者的例子。由 [Feature](../../src/app/features/project/project-item/convert-draft-issue.tsx) 呼叫[具名 RPC](../../src/routes/functions/project/project-item/convert-draft-issue.functions.ts)，完成身分驗證與[靜態圖中的組裝](#context-內部依賴)後，交給同一次交易嘗試。

同一交易先核對歸屬、版本、草稿與既有收錄。若已轉正，核對原 Issue 和目的庫後回傳原結果或拒絕。若尚未轉正，Repository 先確認目的庫建立資格。建立 Issue、更新 Project Item 與建立連結必須共同提交或全部中止。

每個一致性邊界只選一個交易執行器。Bootstrap 負責組裝，Infrastructure 執行交易，來源各自透過 Port 存取資料。所有必要讀取先於寫入。執行器重試時重新取得事實，保留原意圖。[TransactionScope](../../src/core/transaction/scope.ts) 只在當次嘗試有效。不得巢狀開交易、跨嘗試保留交易物件，或把外部平台副作用放在可重試回呼內。

全庫共用一個 [Firestore 執行器](../../src/infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts)。Bootstrap 以 `firestoreUnitOfWork(db).run` 組裝可寫命令，唯讀查詢用 `readFirestoreSnapshot`。Infrastructure 內的 Adapter、事件投遞及平台工作透過 `runFirestoreTransaction` 取得同次嘗試的交易與 Scope。跨 Firestore 與外部儲存的效果另訂完成與復原條件。

所有 Bootstrap 交易接線只傳遞當次嘗試的 TransactionScope。帳戶與成員資格、專案關聯、個人費用、Repository 協作及收件匣都由各自的持久化 Adapter 解包。Wiki 權限、Issue 憑證和刪庫前的保留檢查也適用於注入的回呼。延遲寫入須在原交易仍有效時執行。附件寫入、固定版本查詢、摘要游標與快取、派送工作、確認後的任務、行程、公告及費用均由具名技術實作在內部取得交易。[公告收件匣](../../src/contexts/repository/application/queries/announcement/read-announcement-feed.ts)在 Repository 限制候選規模，於同一快照逐庫確認讀權，再用來源世代與版本比對個人收據。下載、模型推論及平台推送留在可重試交易外，提交前重新核對來源與版本。[架構測試](verification/ast.md)涵蓋直接呼叫、別名、轉匯出及推斷的交易參數。

#### 整合事件與可靠投遞

<a id="diagram-10"></a>

```mermaid
sequenceDiagram
    participant S as 來源用例
    participant T as 來源儲存
    participant D as 派送端
    participant H as 具名訂閱端
    S->>T: 原子寫事實、整合事件及待投遞紀錄
    alt 來源失敗
        T-->>S: 回滾，無成功事件
    else 來源提交
        T-->>S: 來源事實成立
        D->>T: 讀待投遞紀錄
        D->>H: 投遞，重送沿用事件 ID
        H->>H: 獨立交易讀事件與進度；去重及重驗資格
        alt 成功
            H->>H: 原子寫本地效果或待派送工作＋確認或下一頁游標
        else 失敗
            H->>H: 回滾本次，保留進度與來源事實
        end
        H-->>D: 並發也僅提交一次；回報結果
    end
```

Domain Event 留在來源。需要獨立反應時，由發布者定義整合事件。[Bootstrap](../../src/bootstrap/events/repository-event-bus.server.ts)接具名處理者，[Event Bus](../../src/infrastructure/messaging/event-bus/repository/repository-event-bus.server.ts)按訂閱追蹤。外部已接受但回應遺失時按協定用冪等鍵或對帳；未確認則保留待核對。[重送驗收](../../tests/integration/retry-repository-events.test.ts)

## LINE 整合與執行環境約束

LINE 提供身分、互動及訊息協定。Account 擁有帳戶映射，IAM 評估資格，各來源用例決定業務效果。平台目錄不產生新的 Context。沿用具名 Integration，不建立轉送所有 SDK 方法的通用服務。

### LINE 能力族群與路徑分類

| 使用者意圖或外部輸入                    | 接合點                                             | 成功能證明什麼                                   |
| --------------------------------------- | -------------------------------------------------- | ------------------------------------------------ |
| LIFF 初始化、分享、掃碼、開窗與永久連結 | Feature 使用 Browser Adapter                       | 裝置或平台回報操作結果                           |
| 登入、註冊與會話                        | Token 交換、Account 映射、Firebase Auth 與 Session | 取得已驗證身分，仍需依資源授權                   |
| Webhook 事件與附件                      | HTTP 入口、Bootstrap、LINE 接收器與具名處理回呼    | 依協定完成必要接收步驟，後續工作可能仍待處理     |
| Reply、Push、群組通知與選單操作         | 來源用例或具名平台操作使用服務端 Adapter           | 依平台協定判定接受、拒絕或待核對。接受不保證送達 |

平台支援、應用已接線、行為已測試、真實平台已驗收分別記錄。完整方法與適用條件由 [LINE 能力矩陣](../../src/infrastructure/integrations/line/README.md#能力限制與實作矩陣)維護。Service Message 有獨立的 Token 與額度協定，目前沒有正式派送入口。Rich Menu 的正式發布需另行授權。

### LINE 身分驗證

| 階段                                                                                                | 可信輸入與判定                                                                                                                           | 輸出與拒絕                                                                                                                         |
| --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| [交換 LINE 憑證](../../src/bootstrap/operations/line-identity/line-firebase-token.server.ts)        | 服務端檢查來源、方法、輸入並驗證 LINE ID Token。依協定核對簽章或官方驗證結果、issuer、audience、Channel、期限及適用的 nonce、state、PKCE | 依[帳戶映射](../../src/bootstrap/operations/account/line-identity.server.ts)找 UID，符合登入或註冊條件才核發 Firebase Custom Token |
| [建立 Firebase Session](../../src/bootstrap/operations/account/identity/firebase-session.server.ts) | 瀏覽器以 Custom Token 登入 Firebase，取得 Firebase ID Token 後交由服務端核對來源、憑證及帳戶存在性                                       | 成功才設定 Session Cookie。三種憑證不可互換                                                                                        |
| 後續資源授權                                                                                        | 服務端驗證 Session 及帳戶，建立可信 Principal。來源按 Actor、資源、操作與目前狀態判定                                                    | 只交付獲准的結果。保留既有撤銷、拒絕回應與登入後返回原目的地的行為                                                                 |

不得採信瀏覽器提供的 userId、Profile 或未驗證的 Token 內容。跨 Channel 須核對 Provider 與既有綁定，不推定不同 Provider 的使用者等價，也不得因切換登入入口重新建立既有 UID。

### LIFF 瀏覽器原生操作

純原生互動由 Feature 經公開 Browser Adapter 使用 LIFF，依登入狀態、scope、Client、版本和能力可用性區分取消、拒絕與不支援。GPS、相機等另依 Web API 處理。需要保存事實時另發具名服務端操作，不以裝置回報作為授權或提交證明。

既有 Firebase 直連只限已登記的能力及 Security Rules 允許的範圍。Firebase Admin 路徑由服務端驗權。相同操作若有兩種入口，須驗證同一身分與資源狀態下的授權與不變量一致。

### LINE 服務端主動操作

來源用例透過注入的 Port 使用服務端 Adapter。即時 Reply 受回覆條件及 Reply Token 約束，單筆回覆失敗需可診斷且不阻斷其餘可處理事件。主動 Push 需查通知資格及投遞紀錄，依 API 支援沿用 Retry Key。平台設定與憑證管理留在 Integration，僅依已啟用入口執行。[LINE 開發指南](integrations/line/README.md)

### LINE Webhook 接收

[Bootstrap](../../src/bootstrap/operations/line-messaging/line-webhook.server.ts) 注入具名回呼，[接線](../../src/bootstrap/operations/line-messaging/receive.server.ts)提供簽章驗證與工作選取，[接收器](../../src/adapters/in/line/receive.server.ts) 執行時可呼叫，不反向匯入 Bootstrap。

[驗簽](../../src/infrastructure/integrations/line/messaging/webhook/signed-body.server.ts)須用原始本文，禁止重序列化 JSON。依來源、群組治理及業務政策逐事件驗權。按契約以目的地、`webhookEventId` 等穩定識別處理重送與並發。未知事件依協定處理。

#### M03 批次處理的提交順序

<a id="diagram-11"></a>

```mermaid
flowchart TD
    A[限制請求大小] --> B{先驗簽再解析}
    B -->|任一步失敗| X[拒絕分派]
    B -->|通過| C[提交離群] --> D[選取事件] --> E[持久化待排工作]
    E --> F[收集對話來源] --> G[即時群組識別] --> H[附件等後續工作及其餘事件]
```

同批可多次提交。必要步驟失敗即停止並回報，必要工作持久化前不得確認成功。[Webhook 整合案例](../../tests/integration/webhook.test.ts)

| 同批情境                                 | 可觀測結果                                                       |
| ---------------------------------------- | ---------------------------------------------------------------- |
| A 群離群，B 群附件失敗                   | 已提交的離群時間在失敗與重送後仍保留。錯誤簽章不得寫入離群紀錄   |
| `lineJobs` 已提交，Conversation 隨後失敗 | 重送會再處理對話，既有工作 ID 與數量不變                         |
| 群組識別與其他群附件同批                 | 先完成來源收集與識別再解析附件。附件失敗後重送仍只留一筆查核紀錄 |

群聊收集用途、保存義務與生命週期另依[群組訊息治理契約](../design/line/group/message-policy.md#驗收)與來源章程驗證。

## 變更與驗收

先找一個必須成功的情境和一個必須拒絕的反例，再選能判別兩者的最小驗收範圍。文件描述規範，測試結果與提交證據留在 Git 或 CI。不得以現有違規放寬規則，或把目標配置當作已完成的接線。

### 機械化驗收規則

| 要證明的事         | 驗收入口與通過條件                                                                                                                                                     |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 依賴方向與公開入口 | `pnpm check:dependencies` 檢查模組方向、可用入口與循環。改規則時在[邊界案例](../../tests/architecture/boundaries.test.mjs)加入允許及拒絕的最小例                       |
| 契約與所有權       | `pnpm check:architecture` 檢查指令鏈、模組解析、SDK、載入邊界、交易、集合所有權及跨域登記，並執行 `check:contracts`。移除一條匯入後不可留下未使用登記                  |
| 操作相容性         | 核對 Operation ID、傳輸驗證與輸出映射。HTTP 變更另跑 `pnpm check:api-docs` 並核對 [API 清冊](../../src/routes/api/README.md)。平台協定依原入口驗證                     |
| 型別與瀏覽器隔離   | 型別變更跑 `pnpm typecheck`。載入邊界變更以 `pnpm build`、`pnpm check:bundle`、`pnpm check:build-smoke` 與實際瀏覽器請求驗證。確認私密設定、SDK 與特權模組未進入客戶端 |

從同一工作樹重建有向圖時，在專案根目錄執行以下命令。`--view` 會先驗證再輸出 JSON，不另建准入表。

```bash
pnpm i18n:compile
node tests/architecture/architecture.ts --view
```

正式模組的 `nodes[].overviewNode` 對應總圖節點。跨組依賴可從 `overview` 查詢，每列保留來源、目標與 `illustrated` 欄位，完整性檢查通過時所有跨組邊皆已入圖。例如公開契約中有轉出 Port 的入口，Port 也可引用已登記的來源型別。合併節點後的雙向箭頭不表示檔案形成匯入循環，模組與 Context 仍須分別驗證。

從 `dependencies` 的 `source`、`target`、`kind`、`typeOnly` 與 `line` 找匯入位置。只取兩端都在 `src/contexts/` 且分屬不同 Context 的邊，先按「消費檔案、目標 Context」與登記雙向比對，再按「消費 Context、目標 Context」去重，就得到[跨域圖](#context-內部構件與跨域協作)。`collections` 另列集合所有者。原始引用筆數、唯一模組對與跨域方向是三種不同計量。[AST 檢查範圍](verification/ast.md) · [有向圖比對](tooling/graphify.md#有向業務架構視圖)

### Runtime 協作與領域邊界複核

| 風險           | 在正式入口觀察的結果                                                                                                                                    |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 身分與授權     | 無效、過期、錯誤受眾或跨 Provider 誤配不得建立會話。核對正常、撤權、移轉與延遲回應，確認無未授權欄位、計數或匯出                                        |
| 交易與重送     | 檢查雙端資格、並發衝突、拒絕後持久狀態、提交後中斷與同意圖重送。確認無部分寫入、假成功事件或重複本地效果                                                |
| 畫面與讀取成本 | 直連、重載、返回、回焦、重連與切換身分後核對可見內容及實際請求。成本判斷另依[全域讀取驗收](../design/collaboration/global-resource-views.md#6-驗收矩陣) |
| 外部平台       | 驗證缺簽、錯簽、本文變造、並發、重送與外部結果未知。LIFF 模擬器覆蓋環境、取消及拒絕，真實能力另在受控 Channel 與實機驗收                                |

權責移轉前，依[邊界複核](../../src/contexts/domain-map.md#邊界複核)確認新舊所有者、現有消費者、資料保存、相容契約與切換條件。更新受影響的來源章程、Port、接線與依賴登記，驗證拒絕與重送後再移除舊路徑。未決事項留在[待驗證優先序](../../src/contexts/domain-map.md#待驗證優先序)。驗收選擇與完整回歸時機依 [pnpm 指南](workflow/pnpm.md#分階段與並行驗收)。
