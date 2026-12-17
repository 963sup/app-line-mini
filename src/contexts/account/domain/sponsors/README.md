# account / sponsors · 贊助刊登與收藏 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[manage-sponsors.ts](../../application/commands/sponsors/manage-sponsors.ts)、[sponsor-pages.ts](../../application/ports/out/sponsors/sponsor-pages.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

A 收藏 B 組織的已刊登頁面 （核對編輯資格）→ 收藏不授予編輯權；A 收藏 B 組織的已刊登頁面 （收藏不授予編輯權 頁面下架後重讀）→ 目錄與可見收藏略過該頁；目錄與可見收藏略過該頁 （A 收藏 B 組織的已刊登頁面 移除收藏）→ 仍可移除失效收藏。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [sponsor-page.ts](sponsor-page.ts) · [相關測試](../../../../../tests/integration/account-gists-sponsors.test.ts)

## 施工順序

## 待核對

- [ ] 區分收藏與刊登管理資格，附操作與測試路徑。
