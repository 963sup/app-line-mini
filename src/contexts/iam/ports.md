# IAM 操作、契約與驗收

邀請查詢與核銷共用發起資格 （查詢）→ 單一唯讀快照判定收件、治理範圍與外部協作者；邀請查詢與核銷共用發起資格 （寫入）→ 交易重讀資格與世代；交易重讀資格與世代 （成員異動）→ 組裝注入 Account 版本化名冊服務；Firestore Adapter → 僅負責邀請鍵、查詢、保存當前與歷次紀錄。

依邀請與核銷契約驗收邀請狀態與授權效果。邀請、群組在席及先前投影都不足以推定目前資格。授權判定本身不產生成功事件。

[版本化名冊服務](../account/application/services/ownership/ownership.ts) · [邀請查詢](application/queries/grant/read-invitations.ts) · [發起資格](application/services/grant/invitation-authority.ts) · [邀請與核銷](model.md#邀請與核銷) · [邀請出站契約](application/ports/out/grant/invitation-repositories.ts) · [名冊查詢](application/queries/membership/read-members.ts)

| 能力與用例            | 操作者、資源、授權及狀態效果                                                                                 | 模型／用例、入口或 Port                                                                                                                                             | Adapter／組裝與驗收                                                                                                                         |
| --------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| 邀請及一次性分享      | 管理者發出邀請，接收者接受；當前發起資格、目標世代與 attempt 須相符。核銷與 grant 原子提交。                 | [access-invitation](application/commands/grant/access-invitation.ts) · [命令契約](contracts/operations/invitation/manage-invitation.contract.ts) · [查詢契約](contracts/operations/invitation/read-invitations.contract.ts)                        | [接線](../../bootstrap/dependencies/iam/firestore/invitations.server.ts) · [驗收](../../../tests/integration/access-invitations.test.ts)    |
| 管理成員及 Owner 資格 | 有效 Owner 新增或移除成員／撤直接 Owner；版本競爭或移除最後有效 Owner 時保留原名冊。                         | [change-owner-eligibility](application/commands/membership/change-owner-eligibility.ts) · [契約](contracts/operations/membership/change-owner-eligibility.input.ts) | [接線](../../bootstrap/operations/iam/membership/change-owner-eligibility.server.ts) · [驗收](../../../tests/integration/ownership.test.ts) |
| 團隊成員及可見名冊    | 管理者只可將現有成員加入同帳戶的 Team。預期版本失效回 conflict，查閱以有效治理範圍為準。                     | [change-team-membership](application/commands/membership/change-team-membership.ts) · [契約](application/ports/out/membership/change-team-membership.ts)            | [接線](../../bootstrap/operations/account/teams.server.ts) · [驗收](../../../tests/integration/team-membership.test.ts)                     |
| 計算可讀與可寫能力    | 來源用例以實際 UID、庫、角色及團隊世代求有效權限。撤銷直接讀者後，不應藉舊網址讀取私有摘要。查詢無成功事件。 | [can-read-repository](../relationship/domain/relationship/permission.ts) · [契約](contracts/application.ts)                                                               | [接線](../../bootstrap/operations/repository/access.server.ts) · [驗收](../../../tests/integration/repository-named-access.test.ts)         |

[模型與一致性邊界](model.md) · [對外操作清冊](../../../docs/development/operations.md)

**跨域並行驗收。** Account 移轉 Owner 與 IAM 移除成員若使用同一舊版本，兩者須經同一名冊條件寫入。另一條用例驗證兩名登入者同時核銷單次分享連結時，成功方的來源資格與 accepted 紀錄一致。

**模組接線。** 團隊成員命令向 `TeamMembershipStore` 讀取同版名冊與團隊後呼叫[純資格轉移](../relationship/domain/relationship/membership.ts)。Port 的版本條件決定是否可提交，授權政策依同一份來源資料判定。
