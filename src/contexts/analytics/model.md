# Analytics 領域模型

以[來源關係矩陣](../domain-map.md#resource-relationship)辨識歸屬、收錄和來源讀權。歷史指標若需關係生效時點，須由來源公開歷史與覆蓋契約取證；分析投影規格見[全域資源計畫](../../../docs/design/global-resource-views.md#投影與可靠投遞)。

## organization-visibility

純領域服務消費兩組獨立授權的資源識別，各自去重後計數。任一來源尚未有可讀結果時不產出觀測。兩個數字取各自的讀取時點。模型無持久根、寫入交易或新事件。

[計算](domain/organization-visibility/visible-resources.ts) · [模型驗證](tests/domain/organization-visibility/visible-resources.test.ts) · [集合清冊](firestore-collections.json)

Repository 的 Pulse、個人 Contribution 及庫內 Actions 用量沿用各自來源口徑。Explore 的搜尋結果也不構成此處完整的組織觀測。
