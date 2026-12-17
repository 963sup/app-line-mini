# Relationship / Invitation · 存取邀請 · README

[章程](../../../../iam/CONTEXT.md) · [領域模型](../../../../iam/model.md) · [操作與驗收](../../../../iam/ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

預覽與核銷都要求邀請來自分享連結且指定儲存庫，缺少任一條件即回傳 `forbidden`。指定 UID 的邀請另見[具名核銷](../../../../iam/model.md#邀請與核銷)。

- 已由本人核銷？ （是）→ 回傳既有成功，不重複授權；已由本人核銷？ （否）→ 仍待接受且發起資格有效？；仍待接受且發起資格有效？ （否）→ conflict。
- 仍待接受且發起資格有效？ （是）→ 操作；操作 （預覽）→ 回傳目標與期限，不寫入；操作 （核銷）→ 接受者符合條件？。
- 接受者符合條件？ （否）→ forbidden；接受者符合條件？ （是）→ 授權寫入成功？；授權寫入成功？ （否）→ conflict。
- 授權寫入成功？ （是）→ 同交易記錄接受者與 accepted。

到達期限時，仍為 `pending` 的邀請視為過期。發起資格須重驗發起人的現行權限、庫歸屬世代及未封存狀態。核銷另要求接受者帳戶存在，且 UID 與發起者及 `ownerId` 均不同。既有成功只回報核銷結果，不能用來推定目前仍有讀權。

[核銷用例](../../../../iam/application/commands/grant/access-invitation.ts) · [邀請命令](../../../../iam/application/ports/in/grant/invitations.ts) · [交易埠](../../../../iam/application/ports/out/grant/invitation-transaction.ts)

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../../../iam/ports.md) · [模型](../../../../iam/model.md) · [流程](../../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

邀請核銷情境 （他人核銷指定 UID 邀請）→ 拒絕；邀請核銷情境 （指定收件人接受）→ 授予指定範圍；授予指定範圍 （撤權後重送舊邀請）→ 已移除的資格不恢復；邀請核銷情境 （登入持有人主動接受單次分享連結）→ 僅取得該庫摘要讀權。

[章程：適用對象與交付階段](../../../../iam/CONTEXT.md) · [責任邊界](#architecture) · [access-invitation.ts](../invitation.ts) · [相關測試](../../../../../../tests/integration/access-invitations.test.ts)

## 施工順序

## 待核對

- [ ] 核對已核銷邀請的重送結果，附操作與測試路徑。
