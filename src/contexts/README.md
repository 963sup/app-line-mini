# 限界上下文目錄

## 路徑責任總覽

分類不是匯入圖；直接依賴、所有權與交易見 Domain Map、現行架構及來源契約。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Bounded Contexts"]
    Root --> N1["Account · 帳戶及治理事實"]
    Root --> N2["IAM · 資格用例與邀請核銷"]
    Root --> N3["Relationship · 純關係模型"]
    Root --> N4["Repository · 庫、工作、協作與來源事實"]
    Root --> N5["Project · 收錄與規劃"]
    Root --> N6["Content · 內容與證據"]
    Root --> N9["Resource · 營運投入"]
```

子路徑：[account](account/README.md#diagram-overview) · [content](content/README.md#diagram-overview) · [iam](iam/README.md#diagram-overview) · [project](project/README.md#diagram-overview) · [relationship](relationship/README.md#diagram-overview) · [repository](repository/README.md#diagram-overview) · [resource](resource/README.md#diagram-overview)。

每個 Context 持有自己的業務事實、用例與不變量。跨域協作透過公開契約進行。

## 領域文件閱讀索引

| Context／交付        | 作用域                         | 章程                            | 統一語言                         | 領域模型                      | 操作與驗收                    | 根集合                                          |
| -------------------- | ------------------------------ | ------------------------------- | -------------------------------- | ----------------------------- | ----------------------------- | ----------------------------------------------- |
| Account／現行        | `account/AGENTS.md`            | [章程](account/CONTEXT.md)      | [詞彙](account/language.md)      | [模型](account/model.md)      | [Port](account/ports.md)      | [清冊](account/firestore-collections.json)      |
| IAM／現行            | `iam/AGENTS.md`                | [章程](iam/CONTEXT.md)          | [詞彙](iam/language.md)          | [模型](iam/model.md)          | [Port](iam/ports.md)          | [清冊](iam/firestore-collections.json)          |
| Relationship／純模型 | [入口](relationship/README.md) | [章程](relationship/CONTEXT.md) | [詞彙](relationship/language.md) | [模型](relationship/model.md) | [Port](relationship/ports.md) | [清冊](relationship/firestore-collections.json) |
| Repository／現行     | `repository/AGENTS.md`         | [章程](repository/CONTEXT.md)   | [詞彙](repository/language.md)   | [模型](repository/model.md)   | [Port](repository/ports.md)   | [清冊](repository/firestore-collections.json)   |
| Project／現行        | `project/AGENTS.md`            | [章程](project/CONTEXT.md)      | [詞彙](project/language.md)      | [模型](project/model.md)      | [Port](project/ports.md)      | [清冊](project/firestore-collections.json)      |
| Content／首批生效    | `content/AGENTS.md`            | [章程](content/CONTEXT.md)      | [詞彙](content/language.md)      | [模型](content/model.md)      | [Port](content/ports.md)      | [清冊](content/firestore-collections.json)      |
| Resource／四類資源   | `resource/AGENTS.md`           | [章程](resource/CONTEXT.md)     | [詞彙](resource/language.md)     | [模型](resource/model.md)     | [Port](resource/ports.md)     | [清冊](resource/firestore-collections.json)     |

戰略與實施順序由 [Domain Map](domain-map.md) 維護。章程負責情境、邊界、交付與啟動判準，詞彙負責名稱及翻譯，模型負責不變量、狀態及保存，Port 負責操作追蹤、契約、接線及驗收。現行已發布行為以來源程式契約及測試為準，集合以該 Context 的 firestore-collections.json 為準。權責變更須依 [遷移驗收](../../docs/development/architecture.md#變更與驗收)。

## 從需求找到修改點

- 已知線索 （業務事實）→ 從 Domain Module Map 確認所有者；從 Domain Module Map 確認所有者 → 依 model.md 區分權威與衍生資料；已知線索 （畫面、HTTP 或 RPC）→ 依 ports.md 或操作清冊回查輸入契約。
- 依 ports.md 或操作清冊回查輸入契約 → 追查 Bootstrap 組裝、來源用例與測試；依 model.md 區分權威與衍生資料 → 從公開入口確認消費者；追查 Bootstrap 組裝、來源用例與測試 → 從公開入口確認消費者。
- 從公開入口確認消費者 （技術實作）→ Infrastructure；從公開入口確認消費者 （來源授權、固定證據、可靠事件或原子提交）→ 由具名跨域契約追至提供方；由具名跨域契約追至提供方 → 依 Context Mapping 核對直接匯入。
- 從公開入口確認消費者 → 設計檢視記錄測試輸入與操作前後的來源觀察值。

[Domain Module Map](domain-map.md#domain-module-map) · [公開入口](#公開入口) · [具名跨域契約](#具名跨域契約) · [Context Mapping](context-mapping.json)

首批之後仍待決定的權責見[演進順序](domain-map.md#建議實施順序與未決事項)。已接線域中，Project 的逐專案角色與欄位、資源查詢的索引與排行、Repository 的手動 Workflow 也各有獨立的生效條件。對應規格見各列章程及模型。

### 從既有 Operation ID 找來源

已發布的 ID 保留原有前綴。同一前綴可能對應不同來源，先按完整操作查[操作清冊](../../docs/development/operations.md#傳輸入口與意圖的雙向對照)，再定位用例。下表的 `*` 代表同組操作。

| Operation ID                                                                            | 現行來源與修改入口                                                                                                                                                                                                                                                                                 |
| --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `interaction.groupBinding.*`                                                            | [Account 群組綁定](account/ports.md#渠道綁定與交互)管理能力窗口。[LINE Adapter](../infrastructure/integrations/line/README.md)處理平台協定。                                                                                                                                                       |
| `conversation.digestSubscription.*`                                                     | [Content 群聊摘要](content/ports.md#群聊摘要)管理訂閱與摘要。                                                                                                                                                                                                                                      |
| `explore.resources.browse`                                                              | [Repository 公開瀏覽](repository/application/queries/repository/browse-resources.ts)決定可公開的摘要。                                                                                                                                                                                             |
| `explore.resources.search`、`explore.resources.listGlobal`                              | [Account 目錄](account/application/queries/directory/)提供候選範圍及清單游標。Bootstrap 組合[搜尋](../bootstrap/operations/account/search/search-resources.server.ts)與[清單](../bootstrap/operations/account/all/list-global-resources.server.ts)各自的來源查詢，Repository 和 Project 分別驗權。 |
| `notification.inbox.read`、`notification.setNoticeState`、`notification.subscription.*` | [Repository 協作收件匣與 Watch](repository/CONTEXT.md#協作收件匣與關注)管理通知串、個人狀態與儲存庫關注。                                                                                                                                                                                          |
| `notification.sourceReminder.*`、`notification.discussionAnnouncementRead.*`            | [Account 個人提醒與公告已讀](account/ports.md#個人提醒)依當前來源判定期限與版次。                                                                                                                                                                                                                  |
| `knowledge.knowledgeEntry.*`                                                            | [Resource.Information 知識條目](resource/ports.md#知識條目)管理草稿、證據驗證、發布與撤回。                                                                                                                                                                                                        |

### 擴充案例：將專案草稿轉成 Issue

| 設計問題                               | 現行決策與可查證的入口                                                                                                                                                                                                                                                                                                     |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bounded Context 與 Ubiquitous Language | [Project 的 Draft Issue](project/language.md) 是草稿內容，Item ID 定位收錄。[Repository 的 Issue](repository/language.md) 是來源工作，Issue number 只有在庫內才唯一。                                                                                                                                                      |
| Domain Module 與 Domain Model          | [project-item](project/domain/project-item/) 維護[收錄身分](project/model.md)，[issue](repository/domain/issue/) 維護[來源工作](repository/model.md)。若只改收錄呈現，從 Project 查詢開始。                                                                                                                                |
| Context Map 與 Context Mapping         | [Repository 提供 Issue，Project 消費](domain-map.md#context-map上下文關係)。呼叫方向相反，Project 的 [Conversion Port](project/application/ports/out/project-item/convert-draft-issue.ts) 經[來源接線](../bootstrap/operations/repository/collaboration.server.ts)取得能力。只有新增直接跨域 import 才需新增對應匯入登記。 |
| Aggregate Boundary                     | [轉正契約](project/contracts/operations/project-item/convert-draft-issue.contract.ts)保留原 Item ID。Project 管理資格、目的庫建立資格、建立 Issue 與更新 Item 在同一交易成立，兩域各自保留模型與寫入權。用[整合案例](project/tests/integration/project-item/convert-draft-issue.test.ts)核對並行、撤權及解除收錄後重送。   |

擴充時先寫出「哪個事實會變、由誰拒絕、失敗時哪些寫入必須一起消失」。沿用同一語言與生命週期時，先找既有模組。出現獨立規則時，在來源域增加具名模組。當同一詞彙需要不同模型且權責能獨立演進時，再評估新 Context，記錄[協作模式](domain-map.md#context-mapping-patterns)與交接條件。

新增 Context 時同步登記[事實所有權與排除範圍](domain-map.md#bounded-contexts界限上下文)、上方來源索引與模組地圖。新增、搬移或移除 Domain 直屬模組目錄時，同步更新 [Domain Module Map](domain-map.md#domain-module-map) 對應來源列的目錄連結。執行 `pnpm check:architecture` 比對實際目錄、來源文件與直接匯入。聚合是否足以維持不變量仍由來源規格及交易測試判定。

## 七項業務操作語意

以實際行為而非框架、畫面或資料表推導用例。七項是共同分析語言與驗收維度，不是固定的執行順序、資料結構或必須各自建立的程式模組。

| 語意                  | 本質問題                                            | 設計與所有權                                                                                                                                              |
| --------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actor（行為主體）     | 誰正在操作、代表誰？                                | 服務端從可信憑證建立 Principal；具名系統工作依其可信執行上下文，匿名依明確公開政策。不得用呼叫者提供的身分、所選帳戶或資源 Owner 替代實際操作者。         |
| Resource（資源）      | 操作什麼資源、實際歸屬何處？                        | 來源 Context 以穩定識別及關係解析真實資源與 Scope；建立時解析目標容器及預定資源，不假設尚未存在的資源已有 ID。                                            |
| Action（操作）        | 使用者或系統要完成什麼行為？                        | 來源 Application 的具名 Command／Query；HTTP method、RPC、UI、Webhook 只是入口，不能替代業務意圖。                                                        |
| Authorization（授權） | 此 Actor 對此 Resource 是否具有執行 Action 的資格？ | IAM 與來源用例依有效身分、成員、角色、權限、可見性及存取政策判定；預設拒絕，具名匿名政策除外。                                                            |
| Policy（業務規則）    | 即使具備資格，這項行為是否符合業務規則？            | 來源 Domain／Application 維護前置條件、合法關係、不變量與治理限制。IAM 自有 Policy 仍指其存取與治理政策；不得因本模型搬移或重新定義既有領域詞彙。         |
| State（狀態）         | 目前事實為何、允許讀到什麼、成功後如何改變？        | Query 依可見範圍回傳結果而不改變業務事實；Command 依來源規則計算或執行合法轉移，必要時於原子一致性邊界核對前置狀態與版本。拒絕不得造成被拒絕的業務效果。  |
| Event（事件）         | 實際發生了什麼事實？                                | 來源 Context 定義有意義的領域事實與必要事件；需要可靠交付時，業務狀態與待送事件原子保存，提交後再對外投遞。不得將請求意圖、失敗或未確認結果當作成功事實。 |

概念上，命令只有在適用的授權與業務規則均成立、必要狀態條件有效時才可提交；授權和 Policy 可共享必要事實，但不可互相替代。查詢不必產生領域事件，未改變狀態也不必製造成功事件；具業務意義的讀取事實或拒絕紀錄依來源既有規格獨立處理。此模型不要求所有操作都有相同七個參數、七個物件或七個檔案，不新增通用 Operation Engine、Policy Engine 或強制 Event Sourcing。

### 開發與驗收範例：關閉 Issue

- Actor：驗證操作者 → Resource：依穩定 ID 與真實歸屬定位 Issue；Resource：依穩定 ID 與真實歸屬定位 Issue → Action：close Issue → Authorization：來源／IAM 允許關閉？；Authorization：來源／IAM 允許關閉？ （是）→ Policy：狀態可關閉、CloseReason 合法、版次相符？。
- Authorization：來源／IAM 允許關閉？ & Policy：狀態可關閉、CloseReason 合法、版次相符？ （否）→ 拒絕覆寫；Policy：狀態可關閉、CloseReason 合法、版次相符？ （是）→ State：開啟 → 關閉，更新版本；State：開啟 → 關閉，更新版本 （來源要求且提交成功）→ Event：issue.closed 可投遞，重送沿用契約。

原始碼入口：[具名用例](repository/application/commands/issue/manage-issue.ts)、[狀態規則](repository/domain/issue/issue.ts)、[Issue 領域指引](repository/domain/issue/README.md)。驗收依實際用例選擇合法操作、未授權、已授權但規則不符、適用的版本衝突／重送／並行，核對回應、權威狀態與必要事件。七項語意可直接記錄於既有章程、契約及測試，不新增逐操作表單或機械化文件產生器。

## 目錄結構

依需求建立構件。領域規則放在 `domain/<業務模組>/`。同一模組的寫入、讀取和事件處理分別放在 `application/commands/`、`application/queries/` 與 `application/event-handlers/`。域內用例協調放在 `application/services/`，介面放在 `application/ports/{in,out}/`，對外提供的型別與操作放在 `contracts/`。測試依領域、用例或整合範圍放在 `tests/` 下。

## 職責矩陣

全域子域分類、Context 清冊、事實所有權與排除邊界統一見 [Domain Map](domain-map.md#bounded-contexts界限上下文)。詳細業務語意、交付與用例依各 Context 章程及詞彙。

## 靜態依賴

依 [跨邊界依賴矩陣](../../docs/development/architecture.md#跨邊界依賴矩陣)、`AGENTS.md` 與 [架構檢查說明](../../docs/development/verification/ast.md) 核對。從下方公開入口識別各類消費者。核對某筆跨域靜態匯入時，以 [直接匯入登記](context-mapping.json) 定位消費檔案與來源契約。要求執行期注入或訂閱時，循 [具名跨域契約](#具名跨域契約) 找 Bootstrap 接線。Context 內部構件的安置另見 [Context 結構指南](../../docs/development/architecture.md#context-構件安置)。

## 內部構件分類

| 構件                              | 安置與責任                                               |
| --------------------------------- | -------------------------------------------------------- |
| Aggregate / Entity / Value Object | domain/ 業務模組；依生命週期、識別及不變量分類           |
| Domain Policy / Service           | domain/；表達業務規則，不執行 I/O                        |
| Domain Event                      | domain/ 所屬模組的 events/；來源內部語意                 |
| Command / Query / Event Handler   | application/；具名用例、查詢、事件消費                   |
| Inbound / Outbound Port           | application/ports/{in,out}/；由需要能力的 Context 定義   |
| Integration Event                 | 來源 Context 在 contracts/index.ts 公開                  |
| Transport Contract                | contracts/operations/；Valibot schema、穩定 Operation ID |
| Tests / Charter / Language        | tests/、CONTEXT.md、language.md；驗證與定義業務邊界      |

- **MUST** 用 Context 的通用語言命名領域檔案。內部事件放在 `domain/<domain-module>/events/`。向其他 Context 公開時，於 `contracts/events/` 定義整合事件並由 `contracts/index.ts` 匯出。
- **MAY** 依協定和實作需要選用圖中的子目錄。加入第一個實作時建立目錄。

不依資料表或技術 SDK 劃分 Aggregate，不因形式完整建立空目錄、通用 Aggregate Base Class 或全域 Bus。

## 程式安置決策樹

- 新增或修改構件 → 屬於具體業務事實或用例？；屬於具體業務事實或用例？ （否）→ 依責任選 Core / App / Routes / Infrastructure / Environments；屬於具體業務事實或用例？ （是）→ 依章程與通用語言選來源 Context。
- 依章程與通用語言選來源 Context → 規則、模型或合法狀態轉移？；規則、模型或合法狀態轉移？ （是）→ domain/；規則、模型或合法狀態轉移？ （否）→ 具名操作、查詢或事件消費？。
- 具名操作、查詢或事件消費？ （是）→ application/；具名操作、查詢或事件消費？ （否）→ 需外部能力或 I/O 介面？；需外部能力或 I/O 介面？ （是）→ application/ports/；實作留外部。
- 需外部能力或 I/O 介面？ （否）→ 其他消費者需要公開契約？；其他消費者需要公開契約？ （是）→ contracts/ 依消費者選入口；其他消費者需要公開契約？ （否）→ 留在原業務模組或重新判定責任。

跨域時先定位事實所有者、消費者、契約方向、授權、一致性、錯誤與測試，再依[具名跨域契約](#具名跨域契約)確認。不可因操作同時涉及兩域便將業務規則移入 Bootstrap 或 Core。新增 Context 須有可辨識的業務語言與責任邊界；不因新增工具、頁面或技術平台而建立。

## 公開入口

| 公開面                   | 指定消費者                                                         |
| ------------------------ | ------------------------------------------------------------------ |
| contracts/index.ts       | 逐檔登記的其他 Context，及接線所需的 Bootstrap 與 Infrastructure   |
| contracts/client.ts      | App / Browser 及必要傳輸映射                                       |
| contracts/application.ts | Bootstrap 的具名用例組裝                                           |
| contracts/persistence.ts | Infrastructure 及 Bootstrap 所需 Port 與資料協定                   |
| contracts/operations/    | HTTP / RPC 入站 Adapter，既有 Feature 與 Bootstrap 限型別或 Schema |

每個 Context 只提供實際需要的入口。消費限制見[公開契約與依賴反轉](../../docs/development/architecture.md#context-公開契約與依賴反轉)。不得暴露整個私有目錄。來源契約的公開模型不得反向匯入消費者。Operation 實作遵循[操作契約指南](../core/operation/README.md)。

## 命名規範

以各 Context 的 language.md 為準。目錄與檔案採 kebab-case，型別採 PascalCase，函式採 camelCase；Command、Query 與具名組裝使用具體業務動詞及資源詞根，避免模糊的 execute、parse、perform 公開值匯出。維持已發布 Operation ID、資源識別、事件及 wire format 的相容性。更多見[目錄分類規範](../../docs/development/architecture.md#context-構件安置)。

## 業務狀態與一致性管理

| 模式           | 靜態依賴                                                 | Runtime                                  |
| -------------- | -------------------------------------------------------- | ---------------------------------------- |
| 純契約         | A → B 公開契約                                           | 使用來源語意、型別或純政策               |
| 同步查詢／命令 | A → 自身 Port；Bootstrap → B 公開用例及 A 公開 Port      | 注入 B 的具名能力；B 維持來源政策        |
| 整合事件       | B Handler → A 公開事件；Bootstrap → 事件、Handler 與 Bus | A 提交來源狀態及可靠投遞紀錄，Bus 投遞 B |
| 同交易協作     | Bootstrap → 雙方公開 Port、用例與 Adapter                | 必要時共用交易範圍，各自資料所有者讀寫   |

- Bootstrap → Context A：組裝依賴並執行用例
- Context A → A 注入 Port：請求來源事實或能力
- A 注入 Port → Context B 公開能力：依具名契約呼叫
- Context B 公開能力 → Context B 公開能力：來源授權與不變量
- Context B 公開能力 → A 注入 Port：來源結果
- A 注入 Port → Context A：映射結果
- Context A → Context A：自身業務政策
- Context A → Bootstrap：結果

資料根集合所有權依各 Context 的 firestore-collections.json；無集合或未交付者依章程明確記錄。禁止直接操作其他 Context 的私有集合。強一致需求才共用交易；外部不可回滾副作用不在可重試交易 callback 執行。可靠事件依來源提交、目的端去重及重送測試驗收。同步、事件與交易是不同協作模式，不因 Runtime 雙向流動就允許靜態循環。

## 具名跨域契約

### 現行協作案例

- Repository.Activity 簽退投遞至 [Finance 審核](resource/domain/financial/governance.md#簽退審核)，[雙人驗收](../../tests/e2e/activity.spec.ts)涵蓋 Actions 至 Points 重讀。
- [簽退費率](resource/domain/financial/governance.md#簽退費率)由 Finance 在庫預算設定，試算固定於待審案件。
- Finance 預算與財務意圖透過同一交易的 Account 歸附、IAM Owner 評估、Repository 歸屬與完整讀權及 Content 固定版次；Points 接受具名財務交易來源，直接發放查根預算生效狀態；不取得 Points 私有資料。正式啟用依章程及發布驗收。[Finance Port](resource/domain/financial/ports.md) · [Points Port](resource/domain/financial/points/ports.md)

- Content 在同一交易透過 Account 核對綁定及在席，由對話模組判定收集範圍及來源版本。群聊政策、審核與摘要沿用原交易。[接線](../bootstrap/operations/line-messaging/line-conversation.server.ts) · [Port](content/ports.md)
- Content 和 Finance 透過同一 Repository 快照核對完整讀權、Owner 資格與歸屬世代。Content 的[知識條目](content/model.md#knowledge-entry)與 Finance 收據依各自規則查核同庫固定檔案版次。
- Repository.Issue 在同一提交保存跨庫後續工作收據與目的 Issue。Project 草稿轉正使用同一來源建立契約。[跨庫後續工作](repository/ports.md#跨庫後續工作)

### Account 群組綁定與來源用例

Account 管理[群組綁定](account/application/commands/group-binding/manage-line-group.ts)並解析[資源作用域](account/application/queries/group-binding/resolve-line-resource.ts)。Bootstrap 在同一交易提供帳戶歸屬與 IAM 管理資格。Content 依有效綁定和在席狀態決定[群聊收集範圍](content/CONTEXT.md#群聊與證據)，Human 判定[簽到資格](resource/application/queries/human/authorize-bound-check-in.ts)，Repository 判定[群組通知資格](repository/CONTEXT.md#line-群組通知)。任一來源讀取失敗會中止該次查詢。

### Account × IAM

- **MUST** 建立 Enterprise 或 Organization 時，將操作者加入成員及直接 Owner 指派。以同一帳戶版本提交。移除成員時撤銷直接 Owner，再次加入時重新指派。遇到版本衝突時重新讀取並確認。[組裝點](../bootstrap/operations/account/ownership.server.ts)
- **MUST** 有效 Owner 須同時具有該帳戶的有效成員資格與直接 Owner 指派。Enterprise 與 Organization 在所有權移轉、成員退出及角色撤銷後須各有至少一位有效 Owner。三種異動共用帳戶版本檢查。[並行異動與撤銷驗收](../../tests/integration/ownership.test.ts)
- **MUST** 成員資格或角色撤銷後，基於該關係的權限隨之失效；若另有有效授權，IAM 依剩餘依據評估。
- **MUST** Account 保存版本化成員名冊、Team 與直接 Owner 指派；IAM 以它們及來源資源的角色指派決定資格，透過來源提供的 Port 提交資格異動。

### Account × Repository／Project 的寫入交易

- **MUST** Repository 與 Project 在自己的寫入交易內，透過 [Account 公開契約](../bootstrap/operations/account/collaboration.server.ts)核對個人所有者仍存在，或組織所有者的版本仍相符。操作者授權依 IAM 決策，來源 Context 維護資源的不變量。

### Account × Repository

- **MUST** Repository 建立或移轉時，依 Account 提供的帳戶類型確認 Owner 為 User 或 Organization。

Repository 的 IssueClosed 也經[訂閱組裝](../bootstrap/events/repository-event-bus.server.ts)送到 Account。Account 自行決定個人首次成就，重送只重現同一效果。[驗收](../../tests/integration/issue-achievement.test.ts)

### Account × Project

- **MUST** Project 建立時依 Account 提供的帳戶類型確認 Owner 為 User 或 Organization。現行容器命令涵蓋改名、關閉、重開與刪除；移轉需另定用例。

### IAM × Repository

- **MUST** IAM 依 Repository 提供的目標資源、歸屬與可見性評估角色指派及 Outside Collaborator 的特定資源授權。

### IAM × Project

- **MUST** 分別評估 Project 與被引用資源的讀取權；專案可引用多個 Repository，專案存取權不得擴大來源資源權限。

### IAM × Repository 收件匣

- **MUST** 從撤權生效起，開啟舊通知也須套用當下的授權。
- **MUST NOT** 透過通知、訂閱或關注取得來源資源的額外權限或受保護內容。

### IAM × 資源查詢

- **MUST** 即使索引尚未更新，後續查詢也須遵守已生效的撤權。

### Repository × Project

- **MUST** Repository 與 Project 共同依[專案導覽與收錄契約](project/CONTEXT.md#專案與來源資源)處理同所有者導覽與跨庫收錄。
- **MUST** 跨域定位資源時保留來源編號的所屬範圍。
- **MUST** 草稿轉正以 Project 管理資格及 Repository 自己的 Issue 建立資格提交。來源與 Item 同交易寫入，重送依原 Item 判定。[契約與驗收](project/ports.md)
- **MUST** Repository 更名或移轉後，ProjectItem 仍須能透過穩定引用識別同一資源。

### Repository 協作收件匣

Repository 發布 Issue、Pull Request、Discussion 的具名協作 occurrence；Repository 收件匣以消費者 Port 取得事件當時的參與候選及當前讀權，決定提及、參與、訂閱、Watch、審查等接收效果。來源寫入與待投遞同筆提交；每頁消費效果與游標同筆提交。[協作用例](repository/application/event-handlers/inbox/receive-collaboration.ts)

- **MUST** Repository 提供 IssueEdited 來源事實；Repository 收件匣透過具名來源讀取核對接收資格並依自身提及政策更新個人 Thread。來源事實不攜帶歷史正文，也不授予讀權。[提及用例](repository/application/event-handlers/inbox/receive-issue-mention.ts)

- **MUST** Repository 以 Published Language 提供 `IssueClosed` 事件。[群組通知用例](repository/application/event-handlers/delivery/line-group-issue-closed.ts)獨立於個人收件匣，依 Repository 公開及封存狀態、Account 綁定、能力窗口與在席狀態判定派送資格。Bootstrap [登記訂閱](../bootstrap/events/repository-event-bus.server.ts)，LINE Adapter 負責傳輸與重試。

### Repository × 資源查詢

Repository 提供按 Owner 查閱的清單，以及依直接授權取得的最小搜尋摘要。資源查詢合併結果時沿用來源範圍及讀權。候選持久索引依 [全域資源規格](../../docs/design/collaboration/global-resource-views.md)維護。

### Project × Account 個人提醒

- **現行協作。** [來源期限提醒](account/ports.md)在檢查訂閱時同步讀取 Project 日期欄位，由 [Account](account/model.md) 判定 UTC 期限。使用者標為已讀只改變通知收據。

- **候選協作。** 未接入 Project 活動事件；若啟動且通知涉及被引用項目的內容，須依 IAM 決策檢查來源讀取權。

### Project × 資源查詢

- **MUST** 搜尋涵蓋 Project 或其項目時，分別套用 Project 與來源資源的可見性。
- **MUST NOT** 因使用者能找到 Project 而顯示其無權讀取的來源摘要。

## 開發範例

| 需求                     | 安置                                                      |
| ------------------------ | --------------------------------------------------------- |
| Issue 合法關閉與來源事件 | Repository Domain / Application                           |
| Project 收錄來源 Issue   | Project Application；依來源契約驗證                       |
| Owner 與角色資格         | Account 來源事實、IAM 政策、既有跨域交易                  |
| LINE 群組綁定與收集政策  | Account 綁定、Content 收集政策；平台協定留 Infrastructure |
| IssueClosed 通知         | Repository Event Handler；Repository 公開事件             |
| 搜尋結果授權             | Repository、Project 各依來源規則與 IAM 資格決定           |

## 變更與驗收流程

- 章程確認生效範圍 → 模型與 Port 找出既有案例；模型與 Port 找出既有案例 → 記錄操作、執行者資格與初始資料；記錄操作、執行者資格與初始資料 → 操作結果。
- 操作結果 （接受）→ 核對回傳與來源重讀；操作結果 （拒絕）→ 確認受保護資料未變更、未揭露；核對回傳與來源重讀 & 確認受保護資料未變更、未揭露 → 待辦附操作與測試路徑、預期、實測及缺口。
- 待辦附操作與測試路徑、預期、實測及缺口 → 差異已確認？；差異已確認？ （是）→ 安排變更；差異已確認？ （否）→ 暫不安排。

驗收案例用於設計測試，實際交付階段以來源章程為準。

## 驗收

依 [領域文件閱讀索引](#領域文件閱讀索引) 找來源章程和測試。先驗證受影響的規則、用例及公開契約。交易與跨域協作按 [整合測試指引](../../tests/integration/AGENTS.md) 用隔離 Emulator 驗證撤權、競爭、回滾及重送。
