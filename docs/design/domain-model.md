# 組織治理、資源管理與協作領域模型

**狀態** · 候選領域模型。「現行」依各 [Context](../../src/contexts/README.md) 章程與來源契約整理，「GitHub」是外部參考，其餘為候選設計。現行規則以來源章程為準。第 21.5 節列出 GitHub 依據，第 21.6 節指向專案來源。

本文用企業、公司、部門對應 Account 的企業（Enterprise）、組織（Organization）、團隊（Team）。「股份有限公司」與「有限公司」是產品情境用語，法人類型本身無法決定管轄或授權。工作場所（Repository，儲存庫）承載工作事項（Issue）。專案（Project）參考 GitHub Projects v2，負責跨工作場所規劃與追蹤。

**快速索引** · 行號含首尾。先讀目標章節，查關係看第 18 章，核對規則看第 21 章。

- [1. 身分與帳號](#1-身分帳號與個人檔案identity--profile) · L31–48
- [2. 部門與繼承](#2-組織與部門結構organizational-structure) · L50–77
- [3. 成員資格](#3-成員資格與隸屬關係membership) · L79–103
- [4. 申請與邀請](#4-加入申請邀請與成員管理membership-management) · L105–153
- [5. 資源所有權](#5-資源與所有權resource--ownership) · L155–165
- [6. 生命週期](#6-資源與帳號生命週期lifecycle) · L167–182
- [7. 角色與協作身分](#7-角色與協作身分roles--collaborators) · L184–219
- [8. 權限分級](#8-權限與角色配置role--permission) · L221–269
- [9. 實際存取權](#9-授權範圍與實際存取權authorization--access) · L271–298
- [10. 可見性與治理](#10-可見性與治理visibility--governance) · L300–329
- [11. 參與與指派](#11-工作參與與指派participation--assignment) · L331–348
- [12. 工作事項與結案](#12-工作事項與狀態issue-management) · L350–381
- [13. 拆解與相依](#13-工作拆解與相依關係issue-relationships) · L383–400
- [14. Projects v2 項目與檢視](#14-專案與專案項目github-projects-v2) · L402–465
- [15. 專案授權](#15-專案授權project-access) · L467–484
- [16. 討論與管理](#16-討論與內容管理discussion--moderation) · L486–523
- [17. 訂閱與通知](#17-通知訂閱與收件匣notification--inbox) · L525–548
- [18. 資料關係](#18-核心資料關係data-relationships) · L550–642
- [19. 概念區隔](#19-核心語意與概念區隔core-semantics) · L644–710
- [20. 核心問題](#20-核心問題core-questions) · L712–739
- [21. 業務規則與來源](#21-核心業務規則business-rules) · L741–789

## 1. 身分、帳號與個人檔案（Identity & Profile）

- User = 使用者（自然人的個人帳戶）
- Account = 帳戶（User、Enterprise、Organization 的統稱）
- Governed Account = 治理帳戶（企業或公司）
- Identity = 身分
- Authentication = 身分驗證
- Authorization = 授權

**現行** User 代表自然人的個人帳戶。企業和公司各有名冊及治理責任。使用者以個人身分登入，選取治理帳戶只切換操作範圍。身分用來識別主體，身分驗證確認其身分，授權則判斷該主體能否對目標執行指定操作。

- Profile = 個人檔案
- Username = 公開帳號名稱
- Display Name = 顯示名稱
- Avatar = 頭像
- Bio = 個人簡介

**現行** 個人與公司共用平台唯一的 Username。改名後，歷史名稱仍指向同一帳戶。工作場所與部門的網址名稱（Slug）則按所屬帳戶和資源種類區分。名稱用於定位，讀取時仍須核對穩定識別碼、當前歸屬及查閱資格。

## 2. 組織與部門結構（Organizational Structure）

- Enterprise = 企業
- Organization = 公司（組織）
- Team = 部門（團隊）
- Parent Team = 上級部門
- Child Team = 下屬部門

**現行** 公司可獨立存在，也可歸附一個企業。一個企業可管轄多家公司。部門用於人員分組與集體授權，可隸屬企業或公司。

- Enterprise Team = 企業級部門
- Organization Team = 公司級部門
- Independent Team = 獨立部門
- Nested Team = 巢狀部門
- Team Hierarchy = 部門層級結構

**現行** 建立部門時指定上級，或將部門移到另一個上級時，整條上級關係都須能追溯至同一公司的根部門，不得斷鏈、指向自身或形成循環。解除上級關係時保留部門與成員，不要求原有上級關係完整。[Account 部門模型](../../src/contexts/account/model.md)

**GitHub** 公司級部門可形成階層。每個部門最多有一個直接上級，可有多個直接下屬。下屬部門繼承上級部門的存取權。只授予下屬部門的權限不會向上傳遞，也不會傳給同層部門。

例如，營運部可讀取工作場所 A，旗下客服組另獲工作場所 B 的寫入權。客服組因此可讀取 A 並寫入 B，營運部的其他成員不會僅因這項授權取得 B 的寫入權。

### 2.1 部門管理

- Team Creation Permissions = 部門建立權限
- Move Team = 移動部門
- Change Parent Team = 變更上級部門
- Remove Parent Team = 解除上級部門關係

## 3. 成員資格與隸屬關係（Membership）

- Member = 成員
- Membership = 隸屬關係／成員資格
- Enterprise Membership = 企業成員資格
- Organization Membership = 公司成員資格
- Team Membership = 部門成員資格
- Direct Membership = 直接成員資格
- Inherited Membership = 繼承成員資格
- Direct Member = 直接成員
- Inherited Member = 繼承成員

成員是具有特定組織成員資格的人。直接與繼承描述資格的取得途徑，判斷時需指明所屬企業、公司或部門。

- Membership State = 成員資格狀態
- Active = 已生效
- Pending Membership = 待生效的成員資格
- Membership Visibility = 成員資格可見性
- Former Member = 前成員

**現行** 公司的有效成員包括直接名冊上的人，以及經由企業級部門連結取得資格的人。後者須同時在公司所歸附的企業名冊與該公司連結的企業級部門名冊內。這項資格可提供公司基礎權限，既不寫回直接名冊，也不授予公司 Owner 或公司級部門成員身分。

**現行** 查閱部門名冊或異動成員時，須核對部門的實際歸屬。加入公司級部門須在該公司的直接名冊內。部門成員可沿同公司完整且無環的上級關係繼承工作場所角色，但不會因此加入上級部門名冊。移動或解除上級關係後，依新關係重算角色，保留其他有效授權。[IAM 資格計算](../../src/contexts/iam/model.md#資格計算)

**候選** 待生效的成員資格不提供成員權益。前成員描述歷史關係。公開或隱藏隸屬關係只改變誰能看到該關係。

## 4. 加入申請、邀請與成員管理（Membership Management）

### 4.1 部門加入申請

- Membership Request = 加入申請
- Request State = 申請狀態
- Requester = 申請人
- Approver = 審批人
- Approve = 核准
- Reject = 駁回
- Withdraw = 撤回

**候選流程** 公司成員提出加入部門的申請後進入待審批（Pending）。審批人可核准（Approved）或駁回（Rejected），申請人可在決定前撤回（Withdrawn）。核准後以名冊確認加入結果。

### 4.2 邀請

- Invitation = 邀請
- Invitation State = 邀請狀態
- Inviter = 邀請人
- Invitee = 受邀人
- Resend Invitation = 重新發送邀請
- Expiration Date = 到期時間
- Expired = 已過期
- Invite Member = 邀請成員
- Accept Invitation = 接受邀請
- Revoke Invitation = 撤銷邀請
- Invitation Attempt = 一次邀請發行（`attempt`）
- Decline Invitation = 受邀人拒絕邀請（候選）
- Cancel Invitation = 取消邀請（候選用語）

**現行** IAM 用 `attempt` 區分同一邀請的各次發行。待接受（`pending`）的邀請可轉為已接受（`accepted`）、已撤銷（`revoked`）或失敗（`failed`）。期限為七天。到達 `expiresAt` 時，只有仍待接受的邀請會讀為已過期（`expired`）。受邀人拒絕與取消僅列為候選用語。

**現行** 重發須核對前次發行。首次核銷時，IAM 在同一交易重查受邀人、邀請人的當前資格、資源狀態與歸屬世代。授權成功才記為已接受。同一次接受成功後重送只確認既有結果，無法恢復後來被撤銷的權限。

**現行** 接受治理帳戶邀請會加入該帳戶名冊。工作場所邀請只授予單一工作場所的權限，不改變公司成員資格。依邀請內容區分兩種結果。

- 未指定角色的具名邀請與單次分享連結只授予摘要讀權。
- 指定角色的具名邀請授予該次邀請所載的個人直接角色。個人工作場所可指定 Write，公司工作場所可指定第 8.3 節的現行角色。

### 4.3 成員異動

- Add Member = 新增成員
- Remove Member = 移除成員
- Leave Organization = 離開公司
- Reinstate Member = 恢復成員資格
- Convert to Outside Collaborator = 轉為外部協作人員
- Convert to Member = 轉為正式成員

離開或移除成員後，個人帳戶仍可存在。基於原資格的授權失效，其他依據分別判斷。GitHub 允許符合條件的前成員重新加入時選擇是否恢復原權限。重新加入本身不保證恢復原角色與部門。

## 5. 資源與所有權（Resource & Ownership）

- Resource = 資源
- Repository = 工作場所
- Ownership = 所有權／歸屬關係
- Owner = 所有者
- Repository Owner = 工作場所所有者
- Ownership Transfer = 所有權移轉
- Repository Creation Permissions = 工作場所建立權限

**現行** 每個工作場所只歸屬一個帳戶，所有者可以是個人或公司。更名或移轉保留 Repository ID。移轉要求操作者同時具有雙方帳戶的管理資格。移轉後按新歸屬重新判定權限，即使再移回原帳戶，先前歸屬世代的待接受邀請也無法核銷。

## 6. 資源與帳號生命週期（Lifecycle）

- Create = 建立
- Delete = 刪除
- Archive = 封存
- Unarchive = 解除封存
- Transfer = 移轉
- Rename = 重新命名
- Suspend = 停權
- Restore = 恢復
- Archived = 已封存
- Read-only = 唯讀
- Suspended = 已停權
- Deleted = 已刪除

建立、重新命名、移轉、封存與刪除分別改變資源的存在、名稱、歸屬或可操作狀態。停權與恢復在此指帳號使用資格的變更。

## 7. 角色與協作身分（Roles & Collaborators）

**現行** Enterprise Owner 與 Organization Owner 是治理帳戶的管理身分。公司可有多位有效 Owner，旗下工作場所的所有者仍是該公司。移交公司 Owner 指派不會移轉工作場所。

### 7.1 企業

- Enterprise Role = 企業級角色
- Enterprise Owner = 企業最高管理者
- Enterprise Member = 企業成員

### 7.2 公司

- Organization Role = 公司級角色
- Organization Owner = 公司最高管理者
- Organization Member = 公司成員
- Billing Manager = 帳務管理者
- Security Manager = 安全管理者

### 7.3 部門

- Team Role = 部門級角色
- Team Maintainer = 部門主管
- Team Member = 部門成員

### 7.4 工作場所

- Repository Role = 工作場所級角色
- Repository Admin = 工作場所管理者

### 7.5 外部協作身分

- Outside Collaborator = 外部協作人員

**現行** 外部協作人員須同時符合兩個條件：在公司旗下至少一個工作場所具有有效的個人直接角色，且依第 3 章判定為該公司的非成員。僅有摘要讀權者不列入。這項分類本身不授予權限。

例如，某人獲得公司工作場所的直接 Read 角色，原本列為外部協作人員。經連結的企業級部門取得公司成員資格後，便移出外部協作清單。若之後失去最後一項公司成員資格來源且直接角色仍有效，就會重新列入。這兩次分類變更都保留原有的直接角色。

## 8. 權限與角色配置（Role & Permission）

- Role = 角色
- Permission = 權限
- Custom Role = 自訂角色
- Role Assignment = 角色指派
- Base Permissions = 基礎權限
- Member Privileges = 成員權限
- Permission Inheritance = 權限繼承
- Change Role = 變更角色
- Change Permissions = 變更權限

權限是執行特定操作的許可。角色可包含多項權限，透過角色指派授予個人或部門。

### 8.1 角色配置

- Default Role = 預設角色
- Predefined Role = 預定義角色
- Base Role = 基礎角色
- Additional Permissions = 附加權限

預設角色描述未另行指定時採用的角色，預定義角色由系統提供，基礎角色提供自訂角色的起始權限。公司基礎權限則是成員取得存取權的來源。

### 8.2 涵蓋公司所有工作場所的角色

- All-repository Read = 全工作場所讀取權限
- All-repository Triage = 全工作場所分流處理權限
- All-repository Write = 全工作場所寫入權限
- All-repository Maintain = 全工作場所維護權限
- All-repository Admin = 全工作場所管理權限

### 8.3 公司工作場所的角色

**GitHub** 公司可對單一工作場所授予下列角色。要判斷某人的實際權限，還需考慮第 9 章列出的其他授權來源。

- Read = 讀取權限
- Triage = 分流處理權限
- Moderate = 內容管理權限
- Write = 寫入權限
- Maintain = 維護權限
- Admin = 完整管理權限

**現行** IAM 的有效工作場所角色為 Read、Triage、Write、Maintain、Admin。Moderate 僅列作 GitHub 對照，不加入現行角色排序。Moderator 是內容管理身分，見第 16 章。

None（無權限）表示指定範圍內沒有相應權限，不列為可指派角色。此處的 Read 表示讀取權限，通知的已讀狀態另見第 17 章。

### 8.4 個人工作場所的權限身分

**GitHub** 個人工作場所區分所有者（Owner）與協作人員（Collaborator）。所有者可邀請協作人員共同工作。協作人員不因此取得所有權，個人工作場所也不套用公司的基礎權限或第 8.3 節的角色分級。

## 9. 授權範圍與實際存取權（Authorization & Access）

- Principal = 已驗證的操作主體
- Grantee = 受授權對象
- Actor = 操作者
- Target = 操作對象
- Scope = 作用範圍

**現行** IAM 以 Principal 識別當前已驗證的操作者。Actor 記錄誰執行操作。

本文以 Grantee 表示取得授權的個人或部門。例如，主管授權客服組時，操作者是主管，受授權對象是客服組。存取權表示主體對特定資源的存取資格。

- Access = 存取權
- Repository Access = 工作場所存取權
- Team Access = 部門存取權
- Individual Access = 個人存取權
- Direct Access = 直接存取權
- Inherited Access = 繼承存取權
- Grant Access = 授予存取權
- Remove Access / Revoke Access = 移除或撤銷存取權
- Access Control = 存取控制
- Access Source = 存取權來源
- Effective Access = 實際生效存取權
- Effective Permission = 實際生效權限

**現行** IAM 從有效 Owner、個人直接角色、公司基礎權限及部門授權取最高有效角色，再依操作與資源狀態判斷。公開摘要與具名摘要另行判定，見第 10 章。

例如，小林同時擁有工作場所的個人寫入權限及部門讀取權限。移除個人授權後，若部門授權仍有效且沒有其他授權或限制，小林仍可讀取，但無法寫入。

## 10. 可見性與治理（Visibility & Governance）

- Visibility = 可見性
- Public = 公開
- Private = 私有
- Internal = 企業內部
- Change Visibility = 變更可見性

**GitHub** 公開工作場所可供所有人查看，私有工作場所限獲授權者。Internal 適用於支援此設定的企業所屬公司。符合資格的企業成員可跨公司讀取內部工作場所，外部協作身分本身不提供此權限。

**現行** 公開摘要只揭露工作場所名稱。具名摘要讀權適用於該工作場所的目錄與摘要。兩種摘要讀權都不授予 Read 角色。僅有摘要讀權者不能列出或開立工作事項，撤銷最後一個有效角色後也適用此限制。[IAM 讀權判定](../../src/contexts/iam/CONTEXT.md) · [工作場所摘要](../../src/contexts/repository/CONTEXT.md)

公司級部門另使用以下分類。

- Visible = 可見
- Secret = 隱藏

GitHub 的可見部門可由公司成員查看與提及。隱藏部門僅部門成員與公司最高管理者可見，提及文字仍可能顯示部門名稱。

### 10.1 政策與活動紀錄

- Policy = 政策
- Settings = 設定
- Audit Log = 稽核紀錄
- Activity = 活動
- Timeline = 時間軸
- Change History = 變更歷程
- Timestamp = 發生時間

活動紀錄（Activity Log）呈現協作歷程。政策是必須遵循的管理規則，設定控制系統行為。工作事項時間軸呈現留言、指派及狀態變更。稽核紀錄追蹤誰在何時對何種資源執行了什麼操作。

## 11. 工作參與與指派（Participation & Assignment）

- Participant = 參與者
- Contributor = 貢獻者
- Collaborator = 協作人員
- Author = 建立者
- Assignment Eligibility = 受指派資格
- Assignee = 工作受指派人
- Assignment = 工作指派
- Unassign = 解除指派
- Reassign = 重新指派
- Mention = 提及特定人員或部門

**現行** 工作事項的參與者由建立者、當前受指派人與留言作者推導。參與、貢獻、提及與指派本身都不授予工作場所存取權。

**現行** 在未封存的工作場所，具完整讀權者可開立工作事項。Triage 及以上角色可指派、關閉或重新開啟。每項工作同時至多一位受指派人，候選人須有來源工作場所的完整讀權。改派會取代原受指派人，解除指派則清空人選。

**GitHub** 同一工作事項可指派給多人。候選人可包括有權指派的操作者本人、曾在該事項留言的人、具有來源工作場所寫入權限的人，以及具有該工作場所讀取權限的公司成員。

## 12. 工作事項與狀態（Issue Management）

- Issue = 工作事項
- Issue Number = 工作場所內的工作事項編號
- Transfer Issue = 移轉工作事項
- Title = 標題
- Description = 說明
- Issue Type = 工作事項類型
- Task = 任務
- Label = 分類標籤
- Milestone = 里程碑（階段性目標）
- Issue Template = 工作事項範本
- Due Date = 截止日期

**現行** 工作場所管理自己的標籤與里程碑。同名標籤可分屬不同工作場所。每個工作事項可套用多個同庫標籤，同時最多歸入一個同庫里程碑。

**現行** 穩定識別碼定位同一事項，編號只在來源工作場所內有效。

**GitHub** 工作事項只能在同一所有者的工作場所之間移轉，私有事項不能轉到公開工作場所。移轉保留留言及受指派人。目的地須有同名標籤、同名且截止日相同的里程碑才能保留相應關聯。

### 12.1 狀態與結案原因

- Issue State = 工作事項狀態
- Open = 開啟中
- Closed = 已關閉
- Reopen = 重新開啟
- State Reason = 狀態原因
- Completed = 已完成
- Not Planned = 不予執行
- Duplicate = 重複事項

**現行** 開啟中的工作事項沒有結案原因。結案時記錄已完成（`completed`）、不予執行（`not_planned`）或重複事項（`duplicate`）。重新開啟會清除結案原因。結案與重開都保留指派。

## 13. 工作拆解與相依關係（Issue Relationships）

- Parent Issue = 上級工作事項
- Sub-issue = 子工作事項
- Dependency = 相依關係
- Blocking = 阻擋其他事項
- Blocked By = 受其他事項阻擋
- Duplicate Of = 重複於
- Cross-reference = 交叉引用
- Progress = 完成進度

上下層關係描述工作如何拆解，相依關係描述哪些工作會阻擋其他工作。引用另一事項本身不建立上述關係。

**現行** 上下層與阻擋關係都可跨工作場所，建立時須核對兩端資格。兩種關係各自拒絕自我引用與循環。子事項最多有一個直接上級，同一事項則可受多個事項阻擋。解除關係保留兩端事項。

**候選** 以 Duplicate Of 指向原始事項。現行的 `duplicate` 結案原因只說明為何結案，無法據此定位原始事項。

例如，「舉辦說明會」可拆成「確認場地」與「寄發通知」。若通知必須附上地址，則「確認場地」阻擋「寄發通知」。兩者是同層工作事項。

## 14. 專案與專案項目（GitHub Projects v2）

- Project = 專案
- Project Owner = 專案所有者
- Organization Project = 公司專案
- User Project = 個人專案
- Project Item = 專案項目
- Draft Issue = 草稿工作事項

**現行** 專案由個人或公司擁有，編號在同一所有者範圍內唯一。收錄既有事項須有專案管理權與來源事項讀權，可跨工作場所及所有者。同一專案只收錄同一事項一次。不同專案各有自己的項目識別碼與欄位值。

### 14.1 項目操作

- Add Item = 加入專案項目
- Convert to Issue = 將草稿轉為工作事項
- Archive Item = 封存專案項目
- Restore Item = 還原專案項目
- Remove Item = 從專案移除項目

**現行** 草稿轉正須有專案管理權與目的工作場所的 Issue 建立資格。系統在同一交易建立來源事項，並將原項目改為引用該事項。項目識別碼、排序及欄位值保持不變，後續由工作場所維護來源事項。

**現行** 封存項目會將它移出一般檢視，保留收錄與欄位值供還原。移除收錄會解除該專案與來源事項的關係。尚未轉正的草稿只有專案內容，刪除後無法轉正或還原。

### 14.2 欄位與排程

- Project Field = 專案欄位
- Custom Field = 自訂欄位
- Field Value = 欄位值
- Text = 文字
- Number = 數值
- Date = 日期
- Single Select = 單選
- Iteration = 迭代週期
- Project Item Status = 專案項目規劃狀態（Status 欄位）
- Priority = 優先順序
- Start Date = 開始日期
- Target Date = 目標日期

**現行** Status 是專案自有的單選欄位。調整欄位值不會改寫來源事項的結案原因。例如，同一場說明會在活動專案中可標為「進行中」，在宣傳專案中可標為「待排程」，來源事項仍然開啟。

里程碑描述要達成的階段性目標，迭代週期描述安排工作的時間區間。

### 14.3 專案檢視

- Project View = 專案檢視
- Table = 表格
- Board = 看板
- Roadmap = 路線圖
- Filter = 篩選
- Sort = 排序
- Group By = 分組
- Saved View = 已儲存檢視

**現行** 表格、看板與路線圖共用當前讀者有權查看的項目。看板按單選或迭代欄位分組，路線圖呈現日期、迭代週期或來源里程碑期限。篩選或刪除檢視不會解除收錄。

### 14.4 專案生命週期與導覽

- Project State = 專案開關狀態
- Close Project = 關閉專案
- Reopen Project = 重新開啟專案
- Delete Project = 刪除專案
- Repository Link = 工作場所導覽連結

**現行** 關閉專案保留內容，可重新開啟。刪除專案清除專案自有內容。兩者都保留來源事項及其狀態。導覽連結限同一所有者的專案與工作場所，不會自動收錄事項或授權。跨所有者收錄無須導覽連結。

## 15. 專案授權（Project Access）

- Project Access = 專案存取權
- Project Visibility = 專案可見性
- Project Collaborator = 專案協作人員
- Project Base Permission = 專案基礎權限
- Project Read = 專案讀取權限
- Project Write = 專案寫入權限
- Project Admin = 專案管理權限
- Project Item Visibility = 專案項目可見性

**GitHub** 專案可公開或私有。公司最高管理者具有公司專案管理權限。公司成員的專案基礎權限可為無存取權（No access）、讀取、寫入或管理。另可授權部門、個別成員及外部協作人員。個人專案可邀請個人協作。無基礎權限不會取消公開可見性或其他有效授權。

**GitHub 範例** 公開專案收錄私有工作場所的工作事項時，訪客可查看公開專案，仍須具有來源工作場所的讀取權才能查看該事項內容。

**現行** 公開摘要只揭露專案標題。讀取收錄的工作事項時，分別檢查專案與來源工作場所的當前資格。來源撤權後，該讀者的清單與計數會排除受限事項，收錄關係仍可保留。

**目標設計** 逐專案 Read、Write、Admin 角色須等 IAM 有對應授權契約後才開放。

## 16. 討論與內容管理（Discussion & Moderation）

- Discussion = 討論事項
- Comment = 留言
- Discussion Category = 討論分類
- Announcement = 公告
- Open-ended Discussion = 開放式討論
- Question and Answer = 問答
- Poll = 投票
- Poll Option = 投票選項
- Vote = 投票行為
- Reply = 回覆
- Reaction = 表情回應
- Accepted Answer = 已採納回答

GitHub 討論屬於一個分類。分類組織主題，討論形式（Discussion Format）決定互動方式，例如問答可採納回答，投票可提供多個選項。公司層級的討論由指定的來源工作場所承載。公司變更來源時，既有討論不會自動移轉。留言可附於討論或工作事項，回覆則針對既有內容。

### 16.1 內容管理

- Moderator = 內容管理員
- Report Content = 檢舉內容
- Hide Comment = 隱藏留言
- Pin Discussion = 置頂討論
- Lock Conversation = 鎖定對話
- Unlock Conversation = 解除鎖定
- Block User = 封鎖使用者
- Unblock User = 解除封鎖
- Close Discussion = 關閉討論
- Reopen Discussion = 重新開啟討論
- Unmark as Answer = 取消採納回答

**現行** 回覆指向同一討論內的頂層留言。取消採納保留原留言。編輯或刪除已採納的留言前須先取消採納。從討論建立工作事項會保留來源討論與內容。

**現行** 討論關閉後，不能新增、回覆、編輯或刪除留言，也不能新增或取消留言反應。具管理資格者仍可在未封存工作場所的已關閉問答中採納或取消採納回答。這兩項操作更新討論的答案指向與版本，保留留言內容與討論的關閉狀態。[討論管理契約](../../src/contexts/repository/CONTEXT.md)

**現行** 刪除留言會清除本文，保留識別與回覆關係。工作事項結案則不影響符合資格的留言作者編輯或刪除自己的留言。

**候選** 鎖定與解鎖控制後續互動。隱藏限制顯示，檢舉提出審查需求。

**GitHub** 公司最高管理者或內容管理員可以封鎖非公司成員。這會取消待接受的公司與工作場所邀請，移除公司工作場所的協作資格、工作指派與關注等。解除封鎖後應重新確認有效授權，不推定舊授權恢復。

## 17. 通知、訂閱與收件匣（Notification & Inbox）

- Notification = 通知
- Subscription = 訂閱
- Inbox = 收件匣
- Notification Thread = 通知串
- Notification Reason = 通知原因
- Notification Preference = 通知偏好
- Watch = 關注
- Unwatch = 取消關注
- Subscribe = 訂閱個別資源
- Unsubscribe = 取消個別資源訂閱
- Unread = 未讀
- Notification Read = 已讀（Read）
- Saved = 已儲存
- Done = 已處理

訂閱表示希望收到後續更新。提及、工作指派或參與討論都可能產生通知。收到通知不會授予來源資源的存取權。

**現行** 系統依接收者、工作場所、來源種類與來源資源識別碼歸併通知串。接收者可分別設定或取消已讀、已儲存與已處理。接收者可手動標為已讀，因此已讀標記無法證明本人實際看過內容。標為已處理會將通知串移出收件匣，保留已讀、已儲存與訂閱狀態，也不會關閉來源工作事項。

例如，一則未讀通知可同時出現在「已儲存」和「已處理」檢視。若同一人再次收到符合訂閱條件、版本較新的指派，該通知串會以未讀、未處理狀態回到收件匣，並保留已儲存狀態。重送同一版本不會重設這些狀態。

**現行** 關注（Watch）以使用者和工作場所為範圍，個別資源訂閱以接收者和來源資源為範圍。僅因關注收到通知不會自動訂閱該資源。取消關注只移除工作場所層級的訂閱。

## 18. 核心資料關係（Data Relationships）

以下是候選邏輯關係，名稱不指定實體資料表，也不代表已提供對應操作。個人授權以 User 表示，涵蓋成員與非成員。外部協作清單與實際權限由有效來源推導，不能再次作為獨立授權。

### 18.1 身分、組織與部門

| 資料關係                 | 業務語意                   |
| ------------------------ | -------------------------- |
| user_accounts            | 自然人與個人帳戶的對應     |
| account_identities       | 個人帳戶與可驗證身分的關係 |
| enterprise_organizations | 企業與公司的管轄關係       |
| enterprise_teams         | 企業與企業級部門的歸屬關係 |
| organization_teams       | 公司與部門的歸屬關係       |
| organization_team_links  | 公司對所歸附企業的部門連結 |
| team_hierarchy           | 部門與部門的上下層關係     |

### 18.2 成員、申請與邀請

| 資料關係                           | 業務語意                                           |
| ---------------------------------- | -------------------------------------------------- |
| enterprise_members                 | 企業與人的隸屬關係                                 |
| organization_members               | 公司直接名冊，連結部門提供的資格另行推導           |
| team_members                       | 部門與人的隸屬關係                                 |
| team_membership_requests           | 人員向部門提出的加入申請                           |
| organization_blocks                | 公司對非成員的封鎖關係                             |
| organization_invitations           | 公司與受邀人員的邀請關係                           |
| invitation_attempts                | 一次發行的期限、歸屬世代與核銷結果                 |
| repository_invitations             | 工作場所與受邀人員的邀請關係                       |
| organization_outside_collaborators | 依公司有效成員資格與工作場所個人直接角色推導的清單 |

### 18.3 所有權與授權

| 資料關係                   | 業務語意                     |
| -------------------------- | ---------------------------- |
| organization_repositories  | 公司與工作場所的所有關係     |
| user_repositories          | 個人與工作場所的所有關係     |
| organization_projects      | 公司與專案的所有關係         |
| user_projects              | 個人與專案的所有關係         |
| role_assignments           | 受授權對象、角色與作用範圍   |
| role_permissions           | 角色與權限的配置關係         |
| repository_team_access     | 部門對工作場所的存取授權關係 |
| repository_user_access     | 個人在工作場所的直接角色指派 |
| repository_summary_readers | 個人對工作場所的具名摘要讀權 |
| project_team_access        | 部門對專案的存取授權         |
| project_user_access        | 個人對專案的存取授權         |

### 18.4 工作事項

| 資料關係              | 業務語意                           |
| --------------------- | ---------------------------------- |
| repository_labels     | 工作場所與標籤的歸屬關係           |
| repository_milestones | 工作場所與里程碑的歸屬關係         |
| repository_issues     | 工作場所與工作事項的歸屬關係       |
| issue_assignees       | 工作事項的當前受指派人，至多一人   |
| issue_labels          | 工作事項與分類標籤的關係           |
| issue_hierarchy       | 上級工作事項與子工作事項的關係     |
| issue_dependencies    | 工作事項之間有方向的阻擋關係       |
| issue_duplicates      | 候選的原始事項連結，與結案原因分開 |
| issue_references      | 工作事項對其他事項的引用           |
| issue_discussions     | 工作事項與來源討論的關係           |
| issue_milestones      | 工作事項當前所屬的里程碑，至多一個 |
| issue_comments        | 工作事項與留言的關係               |

### 18.5 專案規劃

| 資料關係                  | 業務語意                             |
| ------------------------- | ------------------------------------ |
| project_items             | 專案自有草稿或對來源事項的穩定引用   |
| project_repositories      | 同一所有者下的專案與工作場所導覽連結 |
| project_fields            | 專案定義的欄位                       |
| project_item_field_values | 專案項目在各欄位上的值               |
| project_iterations        | 專案迭代欄位中的各個週期             |
| project_views             | 專案與已儲存檢視的關係               |

### 18.6 討論與通知

| 資料關係                | 業務語意                                         |
| ----------------------- | ------------------------------------------------ |
| repository_discussions  | 工作場所與討論事項的歸屬關係                     |
| discussion_comments     | 討論事項與留言的關係                             |
| comment_replies         | 回覆指向同一討論的頂層留言                       |
| discussion_categories   | 討論事項與分類的關係                             |
| discussion_answers      | 問答與已採納回答的關係                           |
| discussion_polls        | 討論與投票的關係                                 |
| poll_options            | 投票與候選選項的關係                             |
| poll_votes              | 投票人與所選選項的關係                           |
| comment_reactions       | 人員對留言的表情回應                             |
| resource_mentions       | 內容提及的個人或部門                             |
| notification_threads    | 按接收者、工作場所、來源種類及識別碼區分的通知串 |
| repository_watches      | 個人對工作場所的關注                             |
| resource_subscriptions  | 接收者對個別來源資源的訂閱                       |
| notification_recipients | 通知與接收者及其處理狀態的關係                   |
| audit_events            | 操作者、行為、資源與發生時間                     |

## 19. 核心語意與概念區隔（Core Semantics）

「≠」表示兩個概念的業務意義不同。兩者可能同時成立，也可能存在單向推論。例如，已完成的結案事項屬於已關閉事項，但已關閉的事項未必已完成。

### 19.1 身分與隸屬

- User 是 Account 的一種類型，另有 Enterprise 與 Organization。
- Username ≠ Display Name
- Username ≠ User ID
- Direct Membership ≠ Effective Membership
- Invitation ≠ Invitation Attempt
- Invitation State ≠ Membership State
- Principal ≠ Grantee
- User ≠ Member
- Member ≠ Membership
- Membership Request ≠ Invitation
- Invitation ≠ Membership
- Membership Visibility ≠ Membership State
- Collaborator ≠ Member
- Contributor ≠ Member

### 19.2 所有權、授權與治理

- Ownership ≠ Membership
- Ownership ≠ Administrative Role
- Membership ≠ Authorization
- Membership ≠ Access
- Role ≠ Permission
- Permission ≠ Access
- Visibility ≠ Access
- Authentication ≠ Authorization
- Role Assignment ≠ Effective Permission
- Archive ≠ Delete
- Summary Access ≠ Full Read Access
- Transfer ≠ Grant Access
- Activity Log ≠ Audit Log

### 19.3 工作與溝通

- Assignee ≠ Owner
- Assignment ≠ Authorization
- Author ≠ Assignee
- Issue Type ≠ Label
- Parent Issue ≠ Blocking Issue
- Duplicate（結案原因）≠ Duplicate Of（原始事項連結）
- Closed ≠ Completed
- Mention ≠ Assignment
- Subscription ≠ Notification
- Notification Read ≠ Done
- Notification Done ≠ Issue Completed
- Watch（工作場所）≠ Subscription（個別資源）
- Close Discussion ≠ Lock Conversation

### 19.4 專案與工作場所

- Project ≠ Repository
- Project Item ≠ Issue
- Draft Issue ≠ Issue
- Project Item ID ≠ Issue ID
- Project Access ≠ Repository Access
- Project Visibility ≠ Project Item Visibility
- Issue State ≠ Project Item Status
- Project State ≠ Project Item Status
- Archive Item ≠ Close Project
- Repository Link ≠ Project Item
- Milestone ≠ Iteration
- Remove Item ≠ Delete Issue

## 20. 核心問題（Core Questions）

| 核心概念            | 所回答的問題                       |
| ------------------- | ---------------------------------- |
| Identity            | 你是誰？                           |
| Principal           | 這次請求以誰的身分執行？           |
| Grantee             | 哪個人或部門獲得授權？             |
| Authentication      | 如何確認你是誰？                   |
| Membership          | 你隸屬於誰？                       |
| Ownership           | 資源歸誰所有？                     |
| Role                | 你擔任什麼角色？                   |
| Permission          | 你可以做什麼？                     |
| Access              | 你可以存取什麼？                   |
| Authorization       | 你是否被允許執行該操作？           |
| Visibility          | 誰可以看見？                       |
| Policy              | 必須遵循什麼規則？                 |
| Audit Log           | 誰在何時做了什麼？                 |
| Invitation          | 誰邀請誰建立何種關係？             |
| Invitation Attempt  | 哪一次發行仍可接受，哪一次已核銷？ |
| Assignment          | 誰被指派處理什麼工作？             |
| Transfer            | 資源從誰移轉給誰？                 |
| Lifecycle           | 資源目前處於什麼狀態？             |
| Membership Request  | 誰申請加入哪個部門，由誰核准？     |
| Effective Access    | 目前有哪些存取權，分別來自哪裡？   |
| Dependency          | 哪一項工作阻擋了另一項工作？       |
| Project Item        | 這個專案收錄了哪一項工作或草稿？   |
| Project Item Status | 這項工作在該專案的規劃狀態為何？   |
| Repository 收件匣        | 誰因何事收到通知，如何標記？       |

## 21. 核心業務規則（Business Rules）

### 21.1 身分與組織

- 邀請待接受或申請待核准時，這筆邀請或申請本身不提供有效成員資格。
- 協作資格、實際貢獻或資源存取權都不足以證明公司成員資格。外部協作人員不能加入公司級部門。
- 隱藏部門不能有上級或下屬部門。調整部門層級或改為隱藏時，需先確認此限制。
- 部門主管的管理範圍限於所獲授權，擔任主管不會自動取得公司最高管理權限。
- **現行** 有效 Owner 須同時在該企業或公司的直接名冊內且具有直接 Owner 指派。移交、退出、移除或撤銷角色後，仍須至少有一位有效 Owner。

### 21.2 資源與權限

- 身分驗證成功後，仍需依目標、操作與適用政策判斷授權。資源可見不代表可執行所有操作。
- 部門可以獲授工作場所存取權，但不能成為工作場所所有者。管理角色與存取權都不會移轉所有權。
- 公司基礎權限不適用於外部協作人員。公司成員可透過較高的工作場所授權，取得超過基礎權限的操作許可。
- **GitHub** 公司最高管理者具有公司旗下所有工作場所的完整管理權限。此規則不涵蓋個人擁有的工作場所。
- **現行** 移動部門、撤銷授權或變更資格後，IAM 依第 9 章重新計算有效角色。失去最後一個公司成員資格來源後，公司基礎權限與公司級部門授權失效，獨立取得的工作場所個人直接角色與具名摘要讀權各自判斷。
- GitHub 工作場所封存後為唯讀。封存不授予新的讀取權。解除封存後仍依當時有效的權限判斷。

### 21.3 工作與專案

- **現行** 指派時分別檢查操作者的管理資格與受指派人的來源讀權。指派或解除指派均不改變資源所有權與存取權。
- **現行** 只有結案原因為已完成（`completed`）的事項才算完成。專案中的規劃進度由該項目的 Status 表示。
- **現行** 從專案移除已收錄的工作事項時，保留原工作事項及其他專案的收錄。解除導覽連結也保留既有收錄。
- **現行** 專案清單與計數均須套用專案與來源工作場所的當前讀權。調整檢視、分組或篩選不能擴大權限。

### 21.4 討論與通知

- **現行** 討論採納回答後，關聯的工作事項仍依自己的流程結案。
- **現行** 通知的已讀、已處理與已儲存狀態按接收者分別記錄，不影響其他接收者或來源工作事項。

### 21.5 章節依據與適用邊界

第 18–21 章整理前文的關係、問題與規則。關係名稱與候選流程不代表 GitHub 的資料結構或介面。以下按章列出 GitHub 官方對照。

- 第 1–4 章 · [帳戶類型](https://docs.github.com/en/get-started/learning-about-github/types-of-github-accounts)、[公司級部門與權限繼承](https://docs.github.com/en/organizations/organizing-members-into-teams/about-teams)、[公司邀請](https://docs.github.com/en/organizations/managing-membership-in-your-organization/inviting-users-to-join-your-organization)、[移除成員](https://docs.github.com/en/organizations/managing-membership-in-your-organization/removing-a-member-from-your-organization)、[恢復資格](https://docs.github.com/en/organizations/managing-membership-in-your-organization/reinstating-a-former-member-of-your-organization)
- 第 5–8 章 · [個人工作場所的權限](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/repository-access-and-collaboration/permission-levels-for-a-personal-account-repository)、[公司工作場所的角色](https://docs.github.com/en/organizations/managing-user-access-to-your-organizations-repositories/managing-repository-roles/repository-roles-for-an-organization)、[移轉](https://docs.github.com/en/repositories/creating-and-managing-repositories/transferring-a-repository)、[封存](https://docs.github.com/en/repositories/archiving-a-github-repository/archiving-repositories)、[預定義角色](https://docs.github.com/en/organizations/managing-peoples-access-to-your-organization-with-roles/permissions-of-predefined-organization-roles)
- 第 9–10 章 · [公司基礎權限](https://docs.github.com/en/organizations/managing-user-access-to-your-organizations-repositories/managing-repository-roles/setting-base-permissions-for-an-organization)、[內部可見性](https://docs.github.com/en/repositories/creating-and-managing-repositories/about-repositories)、[稽核](https://docs.github.com/en/organizations/keeping-your-organization-secure/managing-security-settings-for-your-organization/reviewing-the-audit-log-for-your-organization)
- 第 11–13 章 · [工作指派與受指派資格](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/assigning-issues-and-pull-requests-to-other-github-users)、[標籤管理](https://docs.github.com/en/issues/using-labels-and-milestones-to-track-work/managing-labels)、[里程碑](https://docs.github.com/en/issues/using-labels-and-milestones-to-track-work/about-milestones)、[結案](https://docs.github.com/en/issues/tracking-your-work-with-issues/administering-issues/closing-an-issue)、[子事項](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/adding-sub-issues)、[相依](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/creating-issue-dependencies)、[重複事項](https://docs.github.com/en/issues/tracking-your-work-with-issues/administering-issues/marking-issues-or-pull-requests-as-a-duplicate)、[事項移轉](https://docs.github.com/en/enterprise-cloud%40latest/issues/tracking-your-work-with-issues/administering-issues/transferring-an-issue-to-another-repository)
- 第 14–15 章 · [草稿轉換](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-items-in-your-project/converting-draft-issues-to-issues)、[封存與移除項目](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-items-in-your-project/archiving-items-from-your-project)、[迭代欄位](https://docs.github.com/en/issues/planning-and-tracking-with-projects/understanding-fields/about-iteration-fields)、[檢視版面](https://docs.github.com/en/issues/planning-and-tracking-with-projects/customizing-views-in-your-project/changing-the-layout-of-a-view)、[專案存取權](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-your-project/managing-access-to-your-projects)、[專案可見性](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-your-project/managing-visibility-of-your-projects)、[關閉與刪除](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-your-project/closing-and-deleting-your-projects)、[導覽連結](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-your-project/adding-your-project-to-a-repository)
- 第 16–17 章 · [公司討論的來源工作場所](https://docs.github.com/en/organizations/managing-organization-settings/enabling-or-disabling-github-discussions-for-an-organization)、[分類](https://docs.github.com/en/discussions/managing-discussions-for-your-community/managing-categories-for-discussions)、[討論管理](https://docs.github.com/en/discussions/managing-discussions-for-your-community/managing-discussions)、[公司封鎖](https://docs.github.com/en/communities/maintaining-your-safety-on-github/blocking-a-user-from-your-organization)、[收件匣與通知標記](https://docs.github.com/en/subscriptions-and-notifications/how-tos/viewing-and-triaging-notifications/managing-notifications-from-your-inbox)、[關注與訂閱](https://docs.github.com/en/subscriptions-and-notifications/how-tos/managing-subscriptions-for-activity-on-github/viewing-your-subscriptions)

### 21.6 專案現行依據

- Account（第 1–4 章） · [章程](../../src/contexts/account/CONTEXT.md)、[詞彙](../../src/contexts/account/language.md)、[直接名冊與部門連結](../../src/contexts/account/model.md)
- IAM（第 2–4、7–10、15 章） · [章程](../../src/contexts/iam/CONTEXT.md)、[詞彙](../../src/contexts/iam/language.md)、[資格計算](../../src/contexts/iam/model.md#資格計算)、[邀請與核銷](../../src/contexts/iam/model.md#邀請與核銷)、[邀請與外部協作分類驗收](../../tests/integration/access-invitations.test.ts)
- Repository（第 5–6、11–13、16 章） · [章程](../../src/contexts/repository/CONTEXT.md)、[詞彙](../../src/contexts/repository/language.md)、[指派與結案](../../src/contexts/repository/domain/issue/issue.ts)、[關係圖](../../src/contexts/repository/domain/issue-relation-graph/relations.ts)
- Project（第 14–15 章） · [章程](../../src/contexts/project/CONTEXT.md)、[詞彙](../../src/contexts/project/language.md)、[收錄與草稿轉正](../../src/contexts/project/domain/project-item/README.md)
- Repository 收件匣（第 17 章） · [章程](../../src/contexts/repository/CONTEXT.md)、[詞彙](../../src/contexts/repository/language.md)、[訂閱與派送](../../src/contexts/repository/CONTEXT.md#訂閱與派送)、[通知串狀態與驗收](notification-threads.md)
