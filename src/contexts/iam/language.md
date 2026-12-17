# IAM 通用語言

發出邀請 → Attempt 識別單次發行；發出邀請 → ownerGeneration 綁定發出時資源歸屬世代；撤銷邀請 → 邀請狀態；移除成員 → 成員資格；取消單庫直接角色 → 單庫指派。

有效角色取當前合法來源的最高值。

Principal：以已驗證的 Firebase UID 識別的操作者。私人帳號讀取權要求主體與目標相同。公開 Profile 摘要要求有效的登入主體。治理帳戶的有效 Owner 須同時在該帳戶的直接成員名冊與直接 Owner 指派名單內。

成員資格、直接授權與有效權限的實作語意及來源規則見[Account 名冊](../account/language.md)與[有效 Owner 判定](../relationship/domain/relationship/ownership.ts)與[章程](CONTEXT.md)。

Repository Role 的有效值為 read、triage、write、maintain、admin。授權決策回傳有效來源及最高角色。具名摘要讀權（Summary Access）只允許查看指定儲存庫的摘要，與個人直接角色分開授予及撤回。Invitee 指指定 UID 有仍待接受且未到期的邀請。

**資格異動**是對名冊提出的命令；**授權決策**是在特定時點對某動作的評估；**邀請核銷**在確認可新增來源資格後完成一次發行。核銷與授權寫入在同一交易完成。帳戶邀請由 Account 寫入成員資格。儲存庫邀請由 Repository 依該次邀請內容寫入具名摘要讀權或個人直接角色。

**Team Membership（團隊成員資格）**是指定帳戶在籍成員在該帳戶 Team 的指派。IAM 判定可授予或撤除資格，Account 持有 Team 與成員紀錄；庫 Team Grant 還需符合 Repository 的團隊世代。
