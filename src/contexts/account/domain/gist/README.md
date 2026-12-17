# account / gist · 個人資源庫 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[manage-gists.ts](../../application/commands/gist/manage-gists.ts)、[gist-library.ts](../../application/ports/out/gist/gist-library.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

作者將公開 Gist 改為私人 （作者重查）→ 仍可見；作者將公開 Gist 改為私人 （原讀者重查）→ 略過該項；作者將公開 Gist 改為私人 （舊版編輯）→ 拒絕覆寫。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [gist.ts](gist.ts) · [相關測試](../../../../../tests/integration/account-gists-sponsors.test.ts)

## 施工順序

## 待核對

- [ ] 檢查非擁有者的讀取範圍，附操作與測試路徑。
