# Repository / action · README

## 操作意圖（候選） · README

名稱 （單數 Action）→ 操作意圖；名稱 （複數 Actions）→ 自動化流程；操作意圖 （現行寫入）→ 簽到與簽退；操作意圖 （查詢）→ list 與 participation。

從[ActivityInput](../../../resource/contracts/activity.ts) 與 [收據](../../../resource/domain/human/check-in-receipt.ts) 開始。依序讀 [邊界](#architecture)、[驗收](#spec)、[施工](#plan) 與 [待辦](#todo)。

<a id="architecture"></a>

## 架構與責任

### 操作意圖（候選） · ARCHITECTURE

群組命令 → 具名操作；MINI App → 具名操作；可信邊界提供身分 → 具名操作；具名操作 → Activity 控制提交；具名操作 → 單數 Action 不引用 Actions Run。

[群組命令](../../../resource/application/commands/human/group-check-in.ts) · [Actions](../actions/README.md)

<a id="spec"></a>

## 驗收規格

### 操作意圖（候選） · SPEC

[候選適用範圍](../../CONTEXT.md#定位與活動的演進範圍)

現行入口由 Activity 處理。MINI App 簽退須指定 `sessionId`，群組簽退以 `requestedAt` 防止延遲命令配對到後來的簽到。兩個入口沿用 [Activity 收據判定](../activity/README.md#spec-對照案例)。

<a id="spec-現行寫入時序"></a>

### 現行寫入時序

此時序由 Activity 執行。MINI App 與 LINE 各自驗證輸入，圖中省略傳輸形式。首次接受才新增事實；同意圖重送不重寫，衝突保留原收據。

- MINI App 或 LINE → 具名操作：提交操作與請求識別
- 具名操作 → Activity 交易：傳入可信身分及意圖
- Activity 交易 → Firestore：讀取資格與來源世代
- 若：資格不符或指定的預期世代不符
  - Activity 交易 → 具名操作：拒絕
- 否則：資格及世代檢查通過
  - Activity 交易 → Firestore：讀取收據
  - 若：已有收據
    - Activity 交易 → 具名操作：相同回傳成功或不符回傳衝突
  - 否則：新請求
    - Activity 交易 → Firestore：按需讀取庫設定與配對資料（未封存時）
    - Activity 交易 → Activity 交易：核對封存、圍欄及合法場次轉移
    - 若：可成立
      - Activity 交易 → Firestore：原子提交場次、指標、收據、事件與必要待送
      - Firestore → Activity 交易：提交完成
      - Activity 交易 → 具名操作：成功
    - 否則：不可成立
      - Activity 交易 → 具名操作：拒絕且不產生成功事實
- 具名操作 → MINI App 或 LINE：回應操作結果

<a id="plan"></a>

## 施工順序

### 操作意圖（候選） · PLAN

模組拆分已核定？ （否）→ 維持現況；模組拆分已核定？ （是）→ 比對兩入口欄位；比對兩入口欄位 → 抽取純意圖型別與轉換；抽取純意圖型別與轉換 → 保留收據編碼順序和傳輸字串；保留收據編碼順序和傳輸字串 → 先測既有兩項，再依核定結果擴充。

<a id="todo"></a>

## 待核對

### 操作意圖（候選） · TODO

- [ ] 分別驗證同鍵同輸入、同鍵改定位、世代變更與歷史收據。
