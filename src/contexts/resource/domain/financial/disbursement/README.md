# finance / disbursement · 撥款意圖 · README

[章程](../governance.md) · [領域模型](../model.md) · [操作與驗收](../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

投遞交易先檢查簽退證據、場次識別與起訖時間。任一項無效就停止，不建立待審紀錄。

- 歸附、庫與本人資格仍有效？ （否）→ 不新增待審紀錄；歸附、庫與本人資格仍有效？ （是）→ 同世代的庫預算有效？；同世代的庫預算有效？ （否）→ 不新增待審紀錄。
- 同世代的庫預算有效？ （是）→ 該場次已有待審或後續紀錄？；該場次已有待審或後續紀錄？ （有）→ 不新增待審紀錄；該場次已有待審或後續紀錄？ （無）→ 建立 pending，核定點數為 null。

以企業 ID 與場次 ID 查重。企業歸附與庫歸屬世代均須相符，庫未封存，本人仍在籍且有完整庫讀權。若該庫預算已設定費率，建立時一併固定費率與試算結果。資格或預算不符時不追補，暫時性儲存失敗則重試。待審不預留額度，也不發點。[簽退審核](../governance.md#簽退審核) · [核准與執行](#spec-對照案例)

[撥款操作](../../../application/commands/financial/operate-disbursement.ts) · [簽退事件處理](../../../application/event-handlers/financial/receive-checkout.ts) · [交易依賴](../../../application/ports/out/financial/disbursement-dependencies.ts)

<a id="spec"></a>

## 驗收規格

### 驗收案例

核對請款、簽退審核與積分交易。

[操作與資格](../ports.md) · [模型](../model.md) · [流程](../../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

財務意圖核准 （請款）→ 沿用固定原金額；財務意圖核准 （待審簽退）→ 合格審核者指定有效點數；沿用固定原金額 & 合格審核者指定有效點數 → 執行時原子消耗預算並寫入 Points 交易；執行時原子消耗預算並寫入 Points 交易 （成功後重送）→ 不重複入帳；外部付款另需憑證，超出本操作範圍。

[章程：適用對象與交付階段](../governance.md) · [責任邊界](#architecture) · [disbursement.ts](../disbursement.ts) · [相關測試](../../../../../../tests/integration/finance-disbursement.test.ts)

合成費率每滿 15 分鐘建議 7 點。橫軸為抽樣時點。

試算例（每完整 15 分鐘 7 點）：0、14、15、29、30、45 分鐘分別為 0、0、7、7、14、21 點；建議值不是實付。

## 施工順序

## 待核對

- [ ] 區分支付意圖與實付證明，附操作與測試路徑。
