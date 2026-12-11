# 0022 候選域權責切換與首批能力

**已採納 · 2026-12-11。** 需求方已核定七域進入交付，並授權依來源事實裁定最小閉環。本紀錄取代 [0001](../README.md#decision-0001) 的群聊寫入者裁定，保留其中的版次、重送、收回與證據約束。各切片的生效以程式、接線、所有權清冊及驗證結果為據。

| Context | 本次作用範圍與政策 |
| --- | --- |
| Conversation | 整體移交既有群聊政策、證據、候選、審核、事項、摘要訂閱與游標。Conversation 在既有文件、政策世代和版次上接管唯一寫入路徑，Interaction 提供綁定與在席，保留 HTTP、LINE 與 Cron 的相同契約及 Firestore 索引。 |
| Analytics | 組織 Insights 的可見 Repository 與 Project 數量由 Analytics 定義及產出。兩個有界可讀來源各自維護事實，任一未就緒時無完整觀測。該觀測是各自讀取時點的可見數；[0007](../README.md#decision-0007) 的歷史週報仍需要來源覆蓋證據。 |
| Schedule | 個人或組織 Owner 在有當前讀權、同歸屬且未封存的 Repository 下建立、改期、取消一筆正式時段。首批只收 UTC 毫秒起訖，起早於迄，取消為終態。讀權由當前來源判定，沒有排他衝突或提醒投遞。 |
| Content | 個人或組織 Owner 在來源 Repository 範圍發布／撤回純文字公告。公告是獨立資產，識別固定，首版不可覆寫。讀者需有現行完整來源讀權；撤回後停止披露。Repository File 與 Wiki 在本決議採納時沿用原版本及所有權。File 後續依 [0023](../README.md#decision-0023) 移交 Content。 |
| Knowledge | Repository Owner 整理、驗證、發布和撤回一條固定主張，引用同庫的固定 File Revision。發布前須已驗證。既有證據不存在或讀者無來源讀權即停止披露；草稿及驗證階段僅 Owner 可讀。 |
| Finance | 組織成員在具完整來源讀權的組織 Repository 提出有固定 File Revision 收據的費用，責任範圍在組織。不同人的組織 Owner 核銷，原幣 TWD、USD 或 JPY 以正整數最小單位保存。具來源讀權的申請人及組織 Owner 可重讀；核准與實付分開，結算未啟用。 |
| Automation | 同一帳戶 Owner 明示發起一個已關閉 Issue 的跨庫後續工作。兩端需屬同一帳戶、有當前來源資格，目的庫須可寫且未封存。Automation 的單次 Run 與 Repository 的 Issue 使用同一交易，一次意圖至多成立一筆結果。流程訂閱及一般委派仍按獨立需求核定。 |

對外傳輸沿用原有身分及來源授權組裝。新記錄固定其 Repository 歸屬世代，Automation 同時固定兩端世代。移出後轉回原 Owner 仍不能重開舊記錄，也不能重播成第二筆執行。新資料的歸屬、身份及寫入入口由各來源 Context 維護；不得把來源 File、Wiki、Issue、Milestone、Actions 或 Contract Evidence 複製成另一份可變事實。有效期限、跨帳戶委派與更廣的受眾權限須另依業務旅程決定。

[移交映射](../../../src/contexts/responsibility-transfer.md) · [Domain Map](../../../src/contexts/domain-map.md) · [V2 遷移規範](../../development/architecture-change-v2.md)
