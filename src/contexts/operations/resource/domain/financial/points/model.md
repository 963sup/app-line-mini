# Points 模型

- PointsProgram：新計畫唯一鍵 enterpriseId；建立後不改名或刪除。
- 同一委派、隸屬版次與授權狀態的原樣重送沿用當前版本。改變狀態或更新隸屬版次須能安全遞增授權版本。
- PointsAuthorization：enterpriseId + organizationId，保存 enabled、affiliationVersion、version、changedBy/At。授權必須匹配 Account 現行歸附世代；撤銷與重新加入不復用舊授權。
- PointsAccount：enterpriseId + userId，查詢與首次異動共用[虛擬初值](../../../../domain/resource-financial-points-account.model.ts)，餘額及序號皆為零，查詢不建立帳戶。

交易前核對計畫發行者、帳戶持有人與委派雙方 → 帳戶、分頁交易和回執符合發行者及持有人？；帳戶、分頁交易和回執符合發行者及持有人？ （否）→ 停止披露或寫入，儲存鍵不足以取代事實；帳戶、分頁交易和回執符合發行者及持有人？ （單筆回執）→ 交易 ID 也相符？；交易 ID 也相符？ （否）→ 停止披露或寫入，儲存鍵不足以取代事實；交易 ID 也相符？ （是）→ 通過來源核對。

- PointsTransaction：不可變 ID、enterpriseId、userId、actorId、可選 sourceOrganizationId、類型、delta、原因、balanceAfter、序號、時間、可選 reversalOf。發放來源不建立第二個餘額。

- 操作 （發放或扣除）→ 以帳戶及 UUID 去重，比對 Actor、來源、操作、金額與原因；操作 （完整沖銷）→ 以原交易 ID 去重，限同帳戶的正數發放或負數扣除，沖銷交易本身不可再沖銷；以帳戶及 UUID 去重，比對 Actor、來源、操作、金額與原因 （新異動）→ 異動非零、餘額非負且數值皆為安全整數？。
- 以原交易 ID 去重，限同帳戶的正數發放或負數扣除，沖銷交易本身不可再沖銷 （新異動）→ 異動非零、餘額非負且數值皆為安全整數？；異動非零、餘額非負且數值皆為安全整數？ （否）→ 拒絕異動，保留餘額與序號；異動非零、餘額非負且數值皆為安全整數？ （是）→ 原子提交不可變交易與餘額，帳戶序號加一。

- 查詢提示、異動前置檢查與寫入共用[異動資格](../../../../domain/resource-financial-points-authorization.policy.ts)。委派組織只有向本組織成員發放之權；他人帳戶讀取隱去餘額及交易，異動回執隱去序號及餘額。企業 Owner 管理全企業帳本；本人可查既有歷史。
- 企業是唯一發行者。組織僅能依有效委派發放。持有人離開後仍可查閱自己的既有企業帳戶。
- 每頁 50 筆，按帳戶序號倒序；不新增 Redis、事件匯流排或另一份餘額。

## Firestore Adapter 與擴充邊界

業務帳本與資料庫解耦；目前使用雜湊帳戶鍵分散不同企業／使用者的寫入，單帳戶仍需序列化。計畫及授權不隨每筆異動更新；授權仍在同一交易讀取。發放來源明確時只需當前來源名冊，移除不參與判定的操作者全域名冊查詢；同一嘗試重用同 UID 的名冊讀取。交易保持 append-only、強一致 Materialized Balance 及以序號倒序 Cursor Pagination。

現有複合索引 `accountId ASC + version DESC` 與錢包探索 `userId` 單欄索引保留；交易 `occurredAt`、`version`、`balanceAfter`、`reason` 與帳戶 `balance`、`version` 豁免不必要的單欄索引，減少 fanout 與順序索引熱點。索引變更須在核准部署後才影響正式環境。不同帳戶寫入互不共用餘額文件，但可能共享授權／計畫讀取；同帳戶競爭不可用最終一致餘額或非原子分片迴避。正式環境尚須以分離的單帳戶／多帳戶流量量測吞吐、P95/P99、重試及 ABORTED 率，再決定擴充。

## Finance 協作

具名 Finance 發放及沖銷保留 financeIntentId；原帳戶序號與不可變交易不變。新發放前讀來源根預算，已啟用時只接受具名共同交易；既有直接發放精確重送仍可回原回執。直接沖銷不得針對含 Finance 意圖的交易。
