# Repository 響應式視圖的路徑與責任

[現行架構 · 讀取、快取與重讀](../../../development/architecture.md#讀取快取與重讀)

**實作與設計約束**　[設計](README.md) · [公理與驗收](laws.md)

程式路徑界定責任，網址定位資源，查詢鍵隔離讀取結果，儲存位置由來源契約決定。

## 目前實作

[公開入口](../../../../src/app/features/repository/index.ts) 的 `useRepository()` 提供具名來源鍵、View 名稱、單筆與分頁觀察、命令執行及精確刷新。讀取經過 `useView` 或 `usePagedView`，寫入以 `useCommand` 註冊具名意圖，關閉 TanStack Mutation 自動重試及斷線排隊。Issue 的 `execute` 另負責目標比對和完成後的來源重讀。[作用域](../../../../src/app/features/repository/provider.tsx) 在已授權的 Repository 外殼建立。全域目錄、個人貢獻與動態由各自的具名讀取攜帶身分。

- 實際路由保留 `/repositories/$ownerId/$repositoryId`。洞察沿用 `/pulse` 與 `/insights`，時間軸位於 `/issues/$issueNumber`，公告動態由全域 Feed 組合。可分享的篩選條件進 URL，身分憑證、權限、快取版本及暫態意圖留在網址之外。
- 來源鍵沿用各操作的型別化前綴與正規化參數。庫內加上 subject、Owner、庫、角色、管理資格與伺服器產生的世代識別。來源用帳戶版本、所有權世代、存取版本及角色區別資格。雜湊僅作快取隔離，伺服器每次重驗。

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A["有效讀者掛載目錄查詢"] --> B{"已有資料、未失效且另有有效讀者？"}
    B -->|是| C["共用同一作用域的查詢狀態"]
    B -->|否| R["發起或共用目錄讀取"]
    R -->|失敗| H["遮蔽快取資料與管理資格"]
    R -->|成功| C
    C -->|背景讀取失敗| H
    C -->|庫內外殼距上次授權成功滿 15 分鐘| U["卸載受保護內容與未提交草稿，等候重驗"]
    U -->|使用者重新確認| R
```

個人與組織共用[側欄](../../../../src/app/features/repository/repository/sidebar-repositories.tsx)及目錄讀取；依[讀取政策](../../../../src/app/query/policy.ts)，停用者不算有效讀者。15 分鐘是瀏覽器顯示上限，與即時撤權及憑證期限無關，計時器不發出讀取。

最後一位有效讀者離開後停止啟動讀取。回前景、恢復連線、再次進入或手動更新才取得遠端變更。帳戶撤權走獨立 IAM 通道。

[按鍵刷新](../../../../src/app/query/refresh.ts)以命中當下的 Query 物件為準。同批按物件合併，後批可取消舊讀取。同鍵快取被替換後，舊批次不得使新物件失效。[併發與替換案例](../../../../tests/repository-views.test.ts)

<a id="diagram-02"></a>

```mermaid
sequenceDiagram
    participant F as Feature 或 Workflow
    participant Q as 刷新排程
    participant C as Query 快取
    F->>Q: 指定精確鍵或前綴
    Q->>C: 展開命中的 Query
    loop 每個命中的物件
        alt 已排程且尚未派發
            Q->>Q: 等待既有工作，不重複派發
        else 新批次
            Q->>Q: 派發時解除合併，容許後批接手
            opt 原物件仍有未完成讀取
                Q->>C: 取消並等待回復
            end
            Q->>C: 僅使仍在快取中的原物件失效
        end
    end
```

無新變更文件、伺服器等待端點或輪詢。舊訊號文件由 Rules 拒絕存取，資料未清除。Firestore 資源仍歸來源 Context，Adapter 位於 `src/infrastructure/persistence/repository/firestore/`。

| 結果                                             | 授權來源及覆蓋                                                                                                                                                                                                                                        | 重讀與失效                                                                                                                                 |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Pulse、社群、流量、依賴、Actions                 | [Pulse](../../../../src/app/features/repository/pulse/repository-pulse.tsx) 7 或 30 天及[具名洞察](../../../../src/app/features/repository/insights/source-insights.tsx)各自的來源期間與截斷旗標                                                      | 依命令影響的指標和期間更新，提交圖及 Fork 沿用共享版本來源                                                                                 |
| Issue 清單、工作時間軸                           | [Issue](../../../../src/app/features/repository/sources/issues.ts) 依清單或庫內編號讀取，只有詳情讀留言及已記錄轉移。[時間軸](../../../../src/app/features/repository/views/timeline.ts) 按時間、種類和識別排序，缺時置末，相同識別內容衝突時拒絕結果 | 留言只更新清單和該項詳情，關係更新涉及的來源庫和目標庫                                                                                     |
| 簽到、活動、參與                                 | [活動](../../../../src/app/features/repository/sources/activity.ts) 依成員、半開區間與場次區分，清單最多 50 筆，日曆另向來源取得                                                                                                                      | 簽到或簽退刷新該庫，展開日曆才讀參與資料                                                                                                   |
| 公告動態、討論、收件匣                           | 依讀者、來源、篩選、版本或游標讀取。公告保留伺服器順序，跨頁依 ID 去重                                                                                                                                                                                | 依發布、修訂、撤回、已讀及訂閱的影響範圍處理                                                                                               |
| 收藏與儲存庫目錄                                 | [查詢鍵](../../../../src/app/features/repository/query-keys.ts)按觀看者分組，分開單庫摘要、個人收藏、熱門庫、目錄列及私人清單。查詢種類與資源識別各占一欄                                                                                             | 收藏異動後按觀看者刷新。即使庫 ID 為 `popular` 或 `rows`，摘要也不能讀到目錄結果。見[隔離測試](../../../../tests/repository-views.test.ts) |
| 目錄、探索、貢獻、標籤、里程碑、模板、Wiki、設定 | 具名目錄與各能力的授權查詢。個人模板由 Rules 保護，單次伺服器讀取                                                                                                                                                                                     | 依各操作的來源鍵更新，跨庫投影須重新驗權                                                                                                   |

[完整讀取上限](../../../../src/infrastructure/persistence/repository/firestore/read-complete-view.server.ts) 用於不支援分頁又需完整資料的來源。Issue、關係、證據、留言、各事件來源、討論與反應等每次子查詢預設 500 筆。個人模板上限 500 筆，Pulse、參與及年度貢獻各 5,000 筆。多讀一筆作溢位判斷，超限回報讀取失敗，禁止用截斷資料計算總數。這些工程上限需用實際流量校準。已提供游標的清單保留按需分頁語意。Inbox 的 Repository 計數、訂閱計數與追蹤總覽使用同一完整讀取規則，每次最多 500 筆候選，超限不回傳部分計數或清單；候選與來源授權在同一讀取交易內取得。

使用 TanStack Query 共用已授權結果。Issue 時間軸是單一明細的純投影，沒有獨立可寫 Collection。跨畫面聯動需要完整本地工作集時才採用 TanStack DB。跨範圍 Project 看板維持由 Project 的讀取契約管理。

## 1. 程式路徑

下列均相對於專案根目錄。只建立實際被消費的檔案。尖括號代表具名能力。

| 位置                                                      | 唯一責任                                                                            |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `src/app/features/repository/index.ts`                    | 唯一公開資源入口，對外提供 useRepository 與必要型別。禁止頁面深層匯入內部資料實作。 |
| `src/app/features/repository/scope.ts`                    | 解析授權範圍、Repository ID 與資格世代。不可自行判定業務讀權。                      |
| `src/app/features/repository/provider.tsx`                | 綁定作用域、查詢客戶端與釋放時機。                                                  |
| `src/app/features/repository/sources/<source>.ts`         | 具名讀取、鍵、覆蓋、限額及選用的 Collection 介接。例如 issues、events、members。    |
| `src/app/features/repository/views/<view>.ts`             | 宣告參數、來源、依賴、衍生結果與當前 View 所需的失效範圍。                          |
| `src/app/features/repository/commands/<intent>.ts`        | 宣告輸入、意圖識別、暫態、對帳與已確認後的影響。                                    |
| `src/app/query/refresh.ts`                                | 以作用域合併失效、取消與補讀。不得把所有業務意圖集中進一個 switch。                 |
| `src/app/pages/repository/<view>/`                        | 顯示狀態、圖表、列表與導覽。不持有權威計數或自行抓資料。                            |
| `src/app/layouts/repository/repository-route.tsx`         | 解析路徑與搜尋參數，掛載作用域。預取遵守同一讀權及來源鍵。                          |
| `src/contexts/repository/contracts/`                      | 具名讀取、命令及事件的公開契約。                                                    |
| `src/contexts/repository/domain/`                         | 狀態轉移、不變量、事件與正式指標的領域語意。                                        |
| `src/contexts/repository/application/{queries,commands}/` | 來源授權、具名讀取與交易協調。                                                      |
| `src/contexts/repository/application/ports/out/`          | 來源定義的外部持久化及讀取需求。                                                    |
| `src/infrastructure/persistence/repository/firestore/`    | 實作來源 Port、序列化、索引、分頁與原子提交。                                       |
| `共用技術介接（未啟用）`                                  | 有第二個可證明的跨資源共用需求時才抽取技術介接。無業務條件或權限決策。              |

領域層不匯入 React、TanStack 或 Firebase。瀏覽器透過具名讀取或命令跨越信任邊界。頁面不取得 Firestore 客戶端。View 的組合入口不構成泛用資料庫查詢 API。

## 2. 使用者網址

公開路徑見[目前實作](#目前實作)，新增入口先核對[路由設定](../../../../vite.config.ts)及[父路由](../../../../src/app/layouts/repository/repository-route.tsx)。

項目的歷史從該項目定位。跨項目動態則從 Repository 定位。篩選條件先驗證再正規化；無效區間、未知視圖或超限參數不可降級成無條件全庫查詢。路由識別不能證明讀權。

## 3. 邏輯識別與快取路徑

以下為概念模型，實際鍵由[查詢鍵定義](../../../../src/app/features/repository/query-keys.ts)與各來源決定。結構化鍵不可用未跳脫的字串串接。

```text
scope     = [tenantId, actorId, eligibilityGeneration, repositoryId, ownershipGeneration]
sourceKey = ["repository", scope, sourceId, contractVersion, canonicalReadParams]
viewKey   = ["view", scope, viewId, definitionVersion, canonicalViewParams]
intentKey = [scope, commandId, intentId]
```

- **來源鍵**表示同一授權下等價的資料與覆蓋範圍。server-side filter、排序、查詢期間與截斷上限若改變回應就入鍵。明示預設值和省略預設值正規化為同一表示。物件鍵排序，僅對無序集合型參數去重排序。
- **視圖鍵**表示同一派生需求。實際有效性另檢查依賴的來源版本與覆蓋，不以每次刷新時間製造新鍵。視圖鍵不要求另存一份結果快取。純展示色彩、展開狀態與捲動位置不進資料鍵。
- **分頁**在同一無限查詢使用 pageParam。游標綁定來源範圍、排序與截至點，條件改變時重啟頁鏈。不同查詢模式不可共用不相容的結果形狀。
- **命令**另驗證目標資源與內容指紋。相同意圖、不同內容拒絕。資格世代改變時先由來源確認原意圖，禁止以新作用域自動重送。

**共用範例。** Board 和 Progress 若已持有相同範圍的完整 issues，可共用來源鍵並各自投影。若 Board 只取得進行中的第一頁，Progress 的完整分母必須由不同的具名讀取取得。不同讀者即使 URL 相同也不得共用受限快取。

## 4. Firestore 邏輯儲存路徑

依[持久化實作](../../../../src/infrastructure/persistence/repository/firestore/)核對集合與文件。Issue 持有目前狀態與版本，事件保存已確認的事實。需要重送保證時，由來源核對作用域、意圖與內容指紋。可重建摘要及聚合須先證明成本需求，並記錄授權分區、區間、時區、覆蓋與截至點。

所有權限由當前來源判定。摘要識別、路徑和雜湊不具授權效力。共享摘要只有在可見集合完全相同且可重新驗證時才可使用。跨項目查詢先確定合法可見範圍，再決定索引與游標。不得為每個 View 複製一份業務事實。

## 5. 文件與變更位置

設計決策更新 `docs/design/repository/reactive-views/README.md`，公理與反例更新 `docs/design/repository/reactive-views/laws.md`，路徑只在本表維護。新增視圖先提出一個可見結果和反例，確認無法由既有定義參數化後再新增定義。新的業務規則回到擁有該事實的來源契約，不能由畫面私自宣告。
