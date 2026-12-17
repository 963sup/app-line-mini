# account / identity · 身分綁定 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[register-line.ts](../../application/ports/out/identity/register-line.ts)、[registered-line-identity.ts](../../application/services/identity/registered-line-identity.ts)。

<a id="spec"></a>

## 驗收規格

<a id="spec-驗收案例"></a>

### 驗收案例

檢查同一外部身分重複綁定。

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

LINE 登入有主綁定 A？ （否，僅有佐證）→ 無法取得帳戶；LINE 登入有主綁定 A？ （是）→ 佐證指向哪個帳戶？；佐證指向哪個帳戶？ （LINE 登入有主綁定 A？）→ registered，取得 A 的 UID；佐證指向哪個帳戶？ （無法取得帳戶）→ conflict。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [line-binding.ts](line-binding.ts) · [LINE 跨入口案例](../../../../../tests/firebase/line-identity.spec.ts)

## 施工順序

## 待核對

- [ ] 檢查同一外部身分重複綁定，附操作與測試路徑。
