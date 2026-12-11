# Repository 領域模型

## 聚合與資源歸屬

Repository 是容器根，以穩定庫 ID 辨識，名稱與 Owner 共同定位。移轉維持庫及庫內資源身分，重驗兩端管理權、舊授權與公開性。封存限制來源命令。Scope 值不能證明當前歸屬。單庫直接角色與團隊世代是授權輸入，IAM 計算有效權限。[容器與地址](domain/repository/repository.ts) · [移轉](application/commands/repository/transfer-repository.ts)

| 模組與一致性邊界                                                                                                  | 不變量及可觀察轉移                                                                                                                                                                         |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Issue](domain/issue/README.md)、[討論](domain/discussion/discussion.ts)                                          | Issue 起始 version 1，依預期版本指派、關閉或重開。留言採請求識別。Discussion 的分類決定能否採納答案；由討論建立 Issue 要保留來源與原留言。                                                 |
| [Label](domain/label/label.ts)、[Milestone](domain/milestone/milestone.ts)、[工作關係](domain/issue-relation-graph/relations.ts) | 標籤、里程碑指派限同庫；一個 Issue 同時最多有一個里程碑。Issue 父子與阻擋關係可跨庫，異動須檢查兩端及同種關係圖的循環。                                                                                          |
| [Wiki](domain/wiki/wiki.ts)                                                        | Wiki 的穩定頁面身分與可變 slug、內容版次分開。                                                                 |
| [活動](domain/activity/check-out.ts)、[圍籬](domain/activity/check-attendance-range.ts)                           | [活動資格](domain/activity/activity-access.ts)核對組織成員、庫讀權與當前 Owner。同一參與者在活動範圍最多一筆進行中場次。簽到／簽退、指標、收據與事件同時提交，晚到指令不得結束較新的場次。來源授權成立後，同一意圖可在封存後重讀既有成功收據。重用請求識別執行不同動作或場次回傳衝突，封存阻止新增異動。[出勤收據](domain/activity/attendance-receipt.ts) |
| 星標、[貢獻](domain/contribution/period.ts)、[Pulse](domain/pulse/README.md)、[Actions](domain/actions/README.md) | 星標是 User–Repository 關係。貢獻、參與者、期間活動及 Run 用量由各自有權的來源推導；訂閱和收件匣在 Notification。                                                                          |

[來源事件](contracts/index.ts)包括 Issue 指派、關閉與活動事實。事件 ID 供訂閱者辨別同次提交。狀態與待送資料同筆建立，消費者在自己的交易保存效果及確認，失敗後重試。使用者可選的 Workflow 依[目錄篩選](domain/actions/workflows.ts)；空目錄時不得將內部成就處理當成可執行的工作流程。[事件交易](../../bootstrap/events/repository-event-bus.server.ts)

[集合所有權登記](firestore-collections.json)（commentReactions 僅為 Issue／Discussion 留言下的子集合；issueTimeline 僅為 Issue 下的新歷史事實子集合） · [操作與驗收](ports.md)

## 模組裁定

| 現行模組 | 模型角色與設計決定 | 決定交易邊界的反例 |
| --- | --- | --- |
| repository、庫授權 | Repository 根治理歸屬、名稱、封存與直接授權。地址為值；有效角色由 IAM 評估。 | 移轉後用舊 Owner 或舊授權寫入必須失敗。容器版本無法取代每筆 Issue 的版本。 |
| issue | Issue 根保留留言、指派、關閉理由與來源版本。提及解析為純規則。 | 關閉父項只改變該 Issue 的狀態。 |
| issue-relation-graph | 父子與阻擋關係都依同種關係的全圖檢查循環；父子關係另受唯一父項、深度與廣度限制。 | 改掛父項時，原邊、新邊及按關係種類共用的圖版本一起提交。即使兩端分屬不同庫，也要阻止第二個父項和循環。[規則](domain/issue-relation-graph/relations.ts) · [交易](../../bootstrap/dependencies/repository/firestore/relations.server.ts) |
| discussion | Discussion 根管理留言、回覆與答案引用。Category 決定可用格式，採納及關閉分別轉移。 | 回覆既有回覆或選取另一討論的留言不能建立合法關係。轉成 Issue 保留來源身分。 |
| label、milestone | 保留兩種可獨立維護的分類資源。Label 的正規化名稱、顏色和 Milestone 的期限是值。指派是資源間關係。 | 同一 Issue 可有兩個 Label；第二個 Milestone 必須取代原指派。不可用同一個多選模型表示兩者。 |
| file、wiki | File 根維護可被引用的 Revision 實體；Wiki Page 根維護頁面與修訂。證據固定版次，頁面按穩定 ID 改名。 | File 新增一版仍可核對舊版，Wiki 改 slug 仍是原頁。兩者各自處理版本競爭。 |
| activity | 以「出勤場次」命名簽到／簽退子模組。場次有穩定身分，位置及精度是值；活動資格、圍籬、可結束的場次是政策。保留每人當前場次指標與事件的交易。 | 晚到的群組簽退不可關閉之後才開始的場次。[場次驗收](../../../tests/integration/activity.test.ts) |
| pulse、contribution | 同域讀取分組。Pulse 計來源事件，Contribution 依個人及期間取來源活動，兩者沒有獨立寫入根。 | 同一 Issue 關閉兩次時，Pulse 的關閉次數與相異 Issue 數應可不同。[彙總](domain/pulse/pulse.ts) |
| actions、星標 | Actions 維護庫內流程語意與具名 Run 查詢；星標為 User–Repository 關係，私人清單屬該使用者。兩者分別保留。 | 內部成就 Run 不因有資料即可手動觸發。重送星標不增加第二筆關係。[Actions](domain/actions/README.md) · [星標驗收](tests/integration/star/set-star.test.ts) |

來源領域事件包括 issue.assigned、issue.closed、activity.checked-in 及 activity.checked-out。公開事件契約和實際訂閱名單分開維護：個人成就、庫內 Actions 與群組通知各自消費關閉事實，彼此不必等待對方的結果。其餘表列查詢和狀態寫入依各自的 Operation 驗收。[公開事件](contracts/index.ts) · [出勤事件](contracts/activity.ts) · [訂閱名單](../../bootstrap/events/repository-event-bus.server.ts)

**公開 Issue 語言。** [Issue 模組](domain/issue/issue.ts)定義合法關閉理由與狀態命令；[公開契約](contracts/index.ts)沿用同一型別。關係圖有自己的[命令及寫入 Port](application/ports/out/issue-relation-graph/manage-issue-relations.ts)，是與單筆 Issue 轉移不同的競爭邊界。

從有完整讀權的 Repository 快照取得 Owner、歸屬世代、封存狀態及 IAM 的有效資格。具名來源建立用例共用 Issue 初始化、編號配置與提交。Project、Automation 各自在同交易提交自己的結果。

Repository 群組操作沿用當前歸屬世代、活動授權及通知政策；資源移轉後重新查核配對。 [群組綁定契約](../../../docs/design/line-group-interaction.md)
