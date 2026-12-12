# Points 模型

- PointsProgram：新計畫唯一鍵 enterpriseId；建立後不改名或刪除。
- PointsAuthorization：enterpriseId + organizationId，保存 enabled、affiliationVersion、version、changedBy/At。授權必須匹配 Account 現行歸附世代；撤銷與重新加入不復用舊授權。
- PointsAccount：enterpriseId + userId，零餘額及序號為虛擬初值；查詢不建立。
- PointsTransaction：不可變 ID、enterpriseId、userId、actorId、可選 sourceOrganizationId、類型、delta、原因、balanceAfter、序號、時間、可選 reversalOf。發放來源不建立第二個餘額。
- 不允許負餘額、零異動或不安全整數；交易與餘額原子提交，帳戶序號每次加一。發放／扣除以帳戶及 UUID 去重，比對 Actor、來源、操作、金額及原因。完整沖銷以原交易 ID 去重，拒絕跨帳戶及沖銷沖銷。
- 委派組織只有向本組織成員發放之權；他人帳戶讀取隱去餘額及交易，異動回執隱去序號及餘額。企業 Owner 管理全企業帳本；本人可查既有歷史。
- 新企業與舊組織文件使用相同結構化雜湊方法，但不同發行者命名空間。舊組織不寫入、不搬移、不併帳。查閱原本當前授權；新帳戶查閱依企業資格及持有歷史。
- 每頁 50 筆，按帳戶序號倒序；不新增 Redis、事件匯流排或另一份餘額。
