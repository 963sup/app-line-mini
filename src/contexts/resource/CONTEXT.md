# Resource · 章程

資源是企業依權責取得、配置與使用的營運投入。Enterprise 負責策略與治理，Organization 協調組織資源，Repository 執行具體作業，Resource 提供作業所需投入。治理作用域依[領域地圖](../domain-map.md#resource-scope-與-business-capability)。

| 維度                                            | 核心問題                                   | 來源責任                                                                                                                                                                                           |
| ----------------------------------------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Human 人力](domain/human/model.md)             | 誰能執行？具備哪些能力與可用時段？         | [Account](../iam/CONTEXT.md)持有身分與名冊，[IAM](../iam/CONTEXT.md)判定資格。排班與分配的權威待用例決定。                                                                                         |
| [Financial 財務](domain/financial/model.md)     | 可投入多少資金？用途受哪些限制？           | Resource.Financial 持有預算、撥配、消耗、財務意圖、費用、對帳與 Points 計畫、委派、餘額及不可變交易。Finance 與 Points 是保留的具名能力與歷史 Operation ID，不再是獨立 Context；原集合及交易不變。 |
| [Physical 實體](domain/physical/model.md)       | 哪些設備、車輛、空間與物料可用？           | Physical 管理物品、持有量與異動歷史。設備預約承諾仍為候選。                                                                                                                                        |
| [Information 資訊](domain/information/model.md) | 依據哪些文件、資料、證據與版次執行及決策？ | Resource.Information 持有檔案、不可變版次、知識條目及具名 Operation 與來源交易；Intangible 持有群聊證據，Repository.Content 持有公告，Repository 持有作業與引用，授權依當前來源。                                                |
| [Intangible 無形](domain/intangible/model.md) | 哪些 AI 能力可用？ | AI 群組助理持有收集政策、證據、推論預算、確認事項與摘要訂閱。 |

現行 Human 已支援簽到、簽退、移動、休息、補卡、請假與查詢。人員能力與時段配置待確認。Human 負責群組目標解析、參與資格、候選範圍、場次、圍籬、重送、查詢及本人通知意圖。私訊是否可送仍須由投遞端重新核對。Repository 提供作用域與權限事實，保留 Activity 操作識別、觀測事實資料路徑及事件契約；Human 持有全域 activeCheckIns 配對指標。兩個入口共用[同一套用例](ports.md#human-參與配對)。

以設備維修為例，Repository 持有維修作業與活動紀錄。[投入分析](model.md#營運投入)涵蓋合格技師、工資與材料預算、工具與零件，以及維修手冊、操作規範與歷史紀錄。

設備候選用例是 Repository 為作業預約共用設備。Repository 保有作業意圖、活動紀錄及資源承諾的引用。既有來源所有權沿用原契約。設備消費者與預約政策確認後，再定義具名操作及接線。
