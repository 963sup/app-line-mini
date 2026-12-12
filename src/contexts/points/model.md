# Points 模型

- PointsProgram：新計畫唯一鍵 enterpriseId；建立後不改名或刪除。
- PointsAuthorization：enterpriseId + organizationId，保存 enabled、affiliationVersion、version、changedBy/At。授權必須匹配 Account 現行歸附世代；撤銷與重新加入不復用舊授權。
- PointsAccount：enterpriseId + userId，零餘額及序號為虛擬初值；查詢不建立。
- PointsTransaction：不可變 ID、enterpriseId、userId、actorId、可選 sourceOrganizationId、類型、delta、原因、balanceAfter、序號、時間、可選 reversalOf。發放來源不建立第二個餘額。
- 不允許負餘額、零異動或不安全整數；交易與餘額原子提交，帳戶序號每次加一。發放／扣除以帳戶及 UUID 去重，比對 Actor、來源、操作、金額及原因。完整沖銷以原交易 ID 去重，拒絕跨帳戶及沖銷沖銷。
- 委派組織只有向本組織成員發放之權；他人帳戶讀取隱去餘額及交易，異動回執隱去序號及餘額。企業 Owner 管理全企業帳本；本人可查既有歷史。
- 新企業與舊組織文件使用相同結構化雜湊方法，但不同發行者命名空間。舊組織不寫入、不搬移、不併帳。查閱原本當前授權；新帳戶查閱依企業資格及持有歷史。
- 每頁 50 筆，按帳戶序號倒序；不新增 Redis、事件匯流排或另一份餘額。

## Firestore Adapter 與擴充邊界

業務帳本與資料庫解耦；目前使用雜湊帳戶鍵分散不同企業／使用者的寫入，單帳戶仍需序列化。計畫及授權不隨每筆異動更新；授權仍在同一交易讀取。發放來源明確時只需當前來源名冊，移除不參與判定的操作者全域名冊查詢；同一嘗試重用同 UID 的名冊讀取。交易保持 append-only、強一致 Materialized Balance 及以序號倒序 Cursor Pagination。

現有複合索引 `accountId ASC + version DESC` 與錢包探索 `userId` 單欄索引保留；交易 `occurredAt`、`version`、`balanceAfter`、`reason` 與帳戶 `balance`、`version` 豁免不必要的單欄索引，減少 fanout 與順序索引熱點。索引變更須在核准部署後才影響正式環境。不同帳戶寫入互不共用餘額文件，但可能共享授權／計畫讀取；同帳戶競爭不可用最終一致餘額或非原子分片迴避。正式環境尚須以分離的單帳戶／多帳戶流量量測吞吐、P95/P99、重試及 ABORTED 率，再決定擴充。

## Finance 協作候選

具名 Finance 發放及沖銷保留 financeIntentId；原帳戶序號與不可變交易不變。新發放前讀來源根預算，已啟用時只接受具名共同交易；既有直接發放精確重送仍可回原回執。直接沖銷不得針對含 Finance 意圖的交易。
