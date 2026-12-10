# Repository 領域模型

## 聚合與資源歸屬

Repository 是容器根，以穩定庫 ID 辨識，名稱與 Owner 共同定位。移轉維持庫及庫內資源身分，重驗兩端管理權、舊授權與公開性。封存限制來源命令。Scope 值不能證明當前歸屬。單庫直接角色與團隊世代是授權輸入，IAM 計算有效權限。[容器與地址](domain/repository/repository.ts) · [移轉](application/commands/repository/transfer-repository.ts)

| 模組與一致性邊界                                                                                                  | 不變量及可觀察轉移                                                                                                                                                                         |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Issue](domain/issue/README.md)、[討論](domain/discussion/discussion.ts)                                          | Issue 起始 version 1，依預期版本指派、關閉或重開。留言採請求識別。Discussion 的分類決定能否採納答案；由討論建立 Issue 要保留來源與原留言。                                                 |
| [Label](domain/label/label.ts)、[Milestone](domain/milestone/milestone.ts)、[工作關係](domain/issue/relations.ts) | 標籤、里程碑與工作關係各有來源庫約束；一個 Issue 同時最多有一個里程碑，關係更動須檢查兩端與循環。                                                                                          |
| [File](domain/file/README.md)、[Wiki](domain/wiki/wiki.ts)                                                        | [File Revision](domain/file/file.ts)保存版本及檔案定位，後來上傳不改舊證據；Wiki 的穩定頁面身分與可變 slug、內容版次分開。                                                                 |
| [活動](domain/activity/check-out.ts)、[圍籬](domain/activity/check-attendance-range.ts)                           | [活動資格](domain/activity/activity-access.ts)核對組織成員、庫讀權與當前 Owner。同一參與者在活動範圍最多一筆進行中場次。簽到／簽退、指標、收據與事件同時提交，晚到指令不得結束較新的場次。 |
| 星標、[貢獻](domain/contribution/period.ts)、[Pulse](domain/pulse/README.md)、[Actions](domain/actions/README.md) | 星標是 User–Repository 關係。貢獻、參與者、期間活動及 Run 用量由各自有權的來源推導；訂閱和收件匣在 Notification。                                                                          |

[來源事件](contracts/index.ts)包括 Issue 指派、關閉與活動事實。事件 ID 供訂閱者辨別同次提交。狀態與待送資料同筆建立，消費者在自己的交易保存效果及確認，失敗後重試。使用者可選的 Workflow 依[目錄篩選](domain/actions/workflows.ts)；空目錄時不得將內部成就處理當成可執行的工作流程。[事件交易](../../bootstrap/events/repository-event-bus.server.ts)

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)
