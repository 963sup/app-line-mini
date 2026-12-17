# project / project-field · 專案欄位 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

直接引用見[list-my-projects.ts](../../application/ports/out/project/list-my-projects.ts)、[manage-fields.ts](../../application/ports/out/project-field/manage-fields.ts)。

<a id="spec"></a>

## 驗收規格

### 驗收案例

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

- 數值欄位 （寫入）→ 核對欄位與值的專案歸屬；核對欄位與值的專案歸屬 （數字 3）→ 寫入數值；核對欄位與值的專案歸屬 （null）→ 清空。
- 核對欄位與值的專案歸屬 （字串 3）→ 拒絕寫入；數值欄位 （投影）→ 有欄位定義？；有欄位定義？ （否）→ 略過該值。
- 有欄位定義？ （有定義但值不合法）→ 投影為 null。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [project-field.ts](project-field.ts) · [相關測試](../../tests/integration/project-field/manage-fields.test.ts)

### 欄位識別與撤權

[欄位與項目決策](../project-item/project-item.ts)以目的專案內的定義核對識別、型別及版本。文件鍵與定義 ID 不符時，拒絕寫入及建立重送，讀取略過該定義。引用 Issue 的 Item 在重送相同值及封存時仍須重驗來源讀權。[領域反例](../../tests/domain/project-field.test.ts) · [交易與讀回](../../tests/integration/project-field/manage-fields.test.ts)
