# IAM 通用語言

Attempt 識別一次邀請發行；ownerGeneration 綁定發出時資源的歸屬世代。撤銷邀請、移除成員與取消單庫直接角色分別改變不同事實。有效角色取當前合法來源的最高值。

Principal：以已驗證的 Firebase UID 識別的操作者。私人帳號讀取權要求主體與目標相同。公開 Profile 摘要要求有效的登入主體。有效 Owner 是指定帳戶的直接 Owner 指派與有效成員資格的交集。

成員資格、直接授權與有效權限的實作語意及來源規則見[業務模組](domain/membership/owner-eligibility.ts)與[章程](CONTEXT.md)。

Repository Role 的有效值為 read、triage、write、maintain、admin。授權決策回傳有效來源及最高角色。摘要讀者僅能查看可見的容器摘要。Invitee 指指定 UID 有仍待接受且未到期的邀請。

**資格異動**是對名冊提出的命令；**授權決策**是在特定時點對某動作的評估；**邀請核銷**在確認可新增來源資格後完成一次發行。存取邀請的核銷與 Repository 的角色指派在同一交易完成。

**Team Membership（團隊成員資格）**是指定帳戶在籍成員在該帳戶 Team 的指派。IAM 判定可授予或撤除資格，Account 持有 Team 與成員紀錄；庫 Team Grant 還需符合 Repository 的團隊世代。
