# Notification

個人公告已讀依接收者及公告來源世代保存版次。讀取與標記前由 Content 和來源 IAM 檢查公告仍有效且具有完整讀權。

支援子域「業務通知管理」。管理收件者的 Thread、Watch 與通知資格。Repository 擁有觸發事件，Interaction 擁有群組綁定，Conversation 擁有待審候選。Notifications 畫面透過具名操作使用兩側資料。 [模型](model.md) · [操作與驗收](ports.md) · [子域與跨域關係](../domain-map.md)

Notification 以接收者、儲存庫及 Issue 的穩定識別管理一條 Thread。Repository 保留每次指派，透過既有 Event Bus 重試投遞。更高指派版本更新 Thread，使其未讀且未完成，保留收藏。相同與較舊版本保留既有狀態。

Inbox 顯示未完成項目。Saved 與 Done 分別依各自旗標選取。伺服器依接收者、檢視及儲存庫查詢，使用事件時間與 Thread ID 排序並分頁，逐頁以目前來源授權解析明細。搜尋同時比對 Issue 編號、標題和儲存庫名稱，依可選的新舊順序跨頁查詢。儲存庫側欄顯示目前授權可見的未完成通知總數，與頁碼和搜尋無關。批次操作逐筆授權後在同一交易提交。[設計與歷史合併規則](../../../docs/design/notification-threads.md)

操作契約見[讀取收件匣](application/queries/inbox/read-inbox.ts)與[更新個人通知狀態](application/commands/inbox/set-notice-state.ts)。

個人收件匣消費 Issue 指派。LINE 群組通知另消費 Repository 的 `IssueClosed` 公開事件，由 Interaction 提供群組綁定、Notification 判定派送資格，再由 LINE 出站 Adapter 投遞。[事件協作](../README.md#具名跨域契約)

Repository Watch 與個別資源訂閱依下節的接收者及來源規則驗收。[Firestore Emulator 測試](../../../tests/integration/notification-inbox.test.ts) · [收件匣與來源導航](../../../tests/browser/workspace-navigation.spec.ts)

### 訂閱與派送

接收者在 Inbox 可切換個別 Issue 指派 Thread 的訂閱。新建 Thread 預設接收後續指派。取消訂閱保留目前狀態與收藏，重新訂閱後接收新的指派。訂閱狀態的修改沿用 Thread 接收者及來源可見性查核。

Repository Watch 是 Repository Subscription 的本人查詢。Notification 以 UID 與 Repository ID 的唯一組合保存訂閱開始時間。Repository 標頭依當前讀權顯示訂閱後最近十筆 Issue 關閉活動。相同訂閱命令重送保留原起點，取消只移除本人訂閱。

通知管理提供本人關注的儲存庫與有效的 Issue 指派訂閱。已完成的 Thread 仍可管理訂閱。自訂篩選與預設排序、分組依登入帳戶保存在目前瀏覽器，套用時重新經過來源授權查詢。[通知中心](../../app/features/notification/inbox/notification-center.tsx)


## LINE 群組通知

來源庫或帳戶刪除時，同交易清理關聯。事件重送只產生一次通知，發送與開啟時都重驗來源可見性。

Issue 關閉的群組通知只派給明確綁定、公開且未封存的來源庫；離群、解綁、移轉、封存或改為私有後重查尚未派送的工作。群組成員資格、Star、指派與活動均無法授予資源權或推定 Watch。部署驗收以實際簽章、Channel、Cron 與真實群組送達為證。[派送與測試](../../../docs/development/line-group-integration.md)

新增通知原因前須有具名來源事件、可解析的收件者、去重依據與撤權後的讀取規則。Project 活動通知仍屬候選。Project 提供已提交的來源事件，Notification 記錄收件理由、Thread 及派送；關聯 Issue 時逐端重驗讀權。已接入的指派與關閉各依[操作表](ports.md)驗收。

**模組決策。** 保留 inbox 與 delivery；在訂閱用例中明確區分 Thread 重新訂閱和 Repository Watch。Watch 的狀態與使用者維護的庫星標各有所有者。[模型](model.md)

**能力與事實邊界。** 向有權收件者呈現來源變更或傳送訊息，保存接收者的 Thread 旗標與 Repository Watch。群組通知還需有效 Interaction 綁定及能力；平台受理回應屬技術交付狀態。 [領域模組](../domain-map.md#domain-module-邊界審查) · [本域模型](model.md)

## 擴展與生效條件

Project 活動通知尚待指名來源事件、需要採取行動的收件者、訂閱及通知量政策。以來源事件和收件者去重；派送前及開啟時重驗當前來源及關聯 Issue 讀權，不因入匣或 Project 管理資格而擴張披露。

### 內容提及第一切片

消費 Repository 的 IssueEdited 時，Notification 針對新提及、非操作者且仍存在、可讀來源的接收者更新同一 Issue Thread；重送不重設旗標。指派版本與內容提及版次分開比較；通知排序時間不倒退。既有取消訂閱及恢復時間界線適用兩個原因，收藏保留。收件匣標示最近來源活動原因，舊資料缺少 reason 時視為 assignment。仍未接通建立／留言提及、參與者及 Repository Watch 主動入匣；不可將此切片視為完整 GitHub 通知。 [用例](application/event-handlers/inbox/receive-issue-mention.ts) · [驗收](../../../tests/integration/issue-edit-notification.test.ts)
