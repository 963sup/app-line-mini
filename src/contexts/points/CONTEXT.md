# Points

Supporting 子域：企業非貨幣獎勵積分。Enterprise 為唯一新發行者，每企業一計畫；User 為持有者，同一企業與 UID 唯一餘額。Organization 是授權發放來源，不持有帳本。有效企業 Owner 可建立計畫、授權／撤銷當前旗下組織，向有效企業直屬成員或旗下組織在籍成員發放、扣除及完整沖銷。被授權組織的有效 Owner 僅可向本組織在籍成員發放；不能扣除、沖銷或查閱他人的統一餘額及跨組織交易，回執只揭露本次異動。企業 Owner 仍可發放給本人；未引入雙人審批或發放預算。

企業帳本的本人查閱權不因調動、離開組織或企業撤銷而消滅；仍須存在的 User 與既有帳戶。非在籍者不可新開帳戶或接受異動；企業有效 Owner 可查既有歷史。組織退出企業立即失去委派；歸附世代變更使重新加入也須重新授權。獨立組織不可發行。既有組織帳本保留原鍵與原欄位，只允許原本具資格者查閱，不接受新寫入或自動遷移，不與企業餘額加總。

Points 持有計畫、授權、餘額及交易。Account 提供當前名冊、企業歸附與世代；IAM 判定有效 Owner；透過技術中立 Unit of Work，在同一交易查權、重送與提交；Firestore 為目前 Adapter。不移交 Finance、Achievement、Repository 事實。不提供現金價值、轉讓、兌換、到期、個人自主扣點、自動發放或跨企業合併；預算及兌換政策另案。

[0025](../../../docs/decisions/README.md#decision-0025) 取代 [0024](../../../docs/decisions/README.md#decision-0024) 的組織發行設計。[語言](language.md) · [模型](model.md) · [驗收](ports.md) · [集合](firestore-collections.json)。
