# 0023 庫內檔案與固定版次歸 Content

2026-12-11，使用者核定將現有庫內 Files 移交 Content 的 file Domain Module。Content 持有檔案、不可變版本與原檔定位。Repository 持有容器、庫治理與 Issue 證據關係。此裁決取代 [0022](../README.md#decision-0022) 中保留 Repository File 所有權的條款。一般內容保管與清除政策沿 [0005](../README.md#decision-0005) 繼續裁決。

- 來源 Repository 以原有讀權、Owner 管理資格及封存狀態治理 Files。跨域固定版次查核經 Content 的具名入口，沿用消費交易內的來源授權。
- Content 接管 files 與 fileRevisions 集合。集合名稱、文件識別、物件路徑、資料形狀、固定引用及既有下載協定延續使用。移交由單一實作讀寫原資料。
- 儲存庫 Content → Files 使用既有檔案用例。舊清單與詳情連結繼續導向同一資源。

[Content 章程](../../../src/contexts/content/CONTEXT.md) · [檔案用例與驗收](../../../src/contexts/content/ports.md)

本輪型別、架構、操作契約、API 清冊、正式建置與 Bundle 檢查通過。18 項隔離 Emulator 整合測試通過，涵蓋檔案版次、撤權、封存、儲存庫移轉及跨域證據。三項定向 Playwright 案例通過，涵蓋舊版次連結、下載、合約證據及桌面與窄畫面導覽。[瀏覽器驗收](../../../tests/browser/repositories.spec.ts)
