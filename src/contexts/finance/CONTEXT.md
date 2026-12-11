# Finance

現行子域「費用核銷與結算」，首批承擔組織費用申請與獨立人工核銷。具有完整來源讀權的組織成員提交。具有同組織直接 Owner 資格的另一人可核准或拒絕。需有當前組織和來源資格才處理，讀取還須為申請人或有效 Owner。

個人草稿與申報進度歸 User，持續由本人查閱。正式申報須明確選擇目前具成員資格的費用承擔組織，沿用其獨立審核資格。Finance 固定原幣、金額、承擔方與收據版次後，在同一交易將草稿轉為正式案件。

群聊報帳是 Conversation 投影，Contract 持有合約價金與履約事實，Content 持有固定收據版次。結算、換匯、總帳、保存協議及更正流程待另案。

[0022](../../../docs/decisions/README.md#decision-0022) · [0003](../../../docs/decisions/README.md#decision-0003) · [模型](model.md) · [Port](ports.md) · [集合清冊](firestore-collections.json) · [職責移交](../responsibility-transfer.md)

已具名的核准費用彙總 `summarize` 接受至多 30 筆明確申報引用，逐筆沿用單筆讀取的組織成員、來源完全讀權、申報人或核銷者資格及固定收據查核。只統計仍可讀的核准申報，依原幣回傳件數與十進位最小貨幣單位字串。彙總涵蓋提供的引用。
