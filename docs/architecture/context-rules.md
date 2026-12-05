# 實作與審查

| 開發階段 | 要確認的問題 | 參考圖 |
|---|---|---|
| 釐清需求 | 誰要對哪個資源做什麼？操作成功後，當事人能觀察到什麼結果？把這個結果寫成驗收例。 | [從問題空間到系統組裝](domain-driven-design-overview.png) |
| 確認歸屬 | 哪個 Context 維護這項事實與規則？若操作跨域，誰提供契約、誰消費、誰有權改變來源資料？ | [上下文映射模式](context-mapping-patterns.png) |
| 接通用例 | 哪個正式入口能重用既有用例？沿呼叫路徑確認輸入、授權與領域不變量。需要持久化或呼叫外部能力時，再選擇對應的 Port 與 Adapter。 | [限界上下文內的連接埠與轉接器](bounded-context-ports-and-adapters.png) |
| 審查與驗收 | 依賴是否指向定義契約的一方？從正式入口執行驗收例。涉及寫入時，重新讀取結果，並確認越權操作遭拒後資料仍保持原狀。 | [六邊形架構的依賴方向](hexagonal-architecture-dependency-direction.png) |

## 實作與審查規則

- **MUST** 依[戰略設計](strategy.md)、Context 的 `CONTEXT.md` 與[上下文映射](context-map.md)辨識業務事實與契約。改詞義時同步更新 `language.md` 與行為測試，改子域分類時查[子域清單](subdomains.md)。調整契約時驗證消費者並記錄決策。
- **MUST** 新入口共用來源 Context 的用例與不變量。Client SDK 讀寫由 Firestore Rules 授權；需要伺服器特權時，由 Server Function 驗證身分與資源權限。Webhook Adapter 驗證來源簽章後才呼叫用例。
- **MUST** Domain 僅依賴同一 Context 的 Domain。Application 可引用自身、Domain 和同 Context 的公開契約。對外能力透過埠接入，Composition 選擇實作。
- **MUST** 跨 Context 經消費者的 Adapter 使用具名公開契約。業務契約由 `contracts/index.ts` 明確匯出，且獨立於內部模型。UI 由 `ui/index.ts` 匯出。跨域伺服器組裝入口在提供方的 `composition/*.server.ts` 首行標記 `/** @publicServerContract */`。
- **MUST** 手寫 HTTP 組裝入口以 `/** @publicHttpRoute /api/實際路徑 */` 登記唯一使用路由。生成路由按操作 ID 使用同名畫面、Server Function 或 HTTP handler。
- **MUST** 先在 `CONTEXT.md` 記錄驗收例，並由來源 Context 維護用例與測試。寫入驗證拒絕、重讀、重試與並行，Adapter 驗證持久化一致性。對外事件與還原依章程驗收。
- **MUST** 審查生成預案與保留檔案的依賴，包含靜態匯入、型別、再匯出及可解析的動態匯入。取消入口後確認消費者與模組循環。
- **MUST** 在 CI 檢查型別、行為、契約與模組邊界。程式碼審查核對規則歸屬與交易邊界。
- **SHOULD** 業務有歧義時在戰略工作表保留原話、反例與待確認者。依章程的建模問題選擇實體、值物件、聚合及工廠。

## 功能契約規則

- **MUST** 以穩定操作 ID 維護同名 JSON 與 Markdown。依操作決策表的身分、授權、輸入、結果及受眾實作，驗收表記錄可觀察的結果及證據。個別預設、例外及選項以分級條文記錄。
- **MUST** 保持提案狀態直到實作與測試完成。標為已實作時填妥決策表，連結實際用例與對應測試，依生成器的檢查註明不適用的欄位。
- **MUST NOT** 手改「已選能力」區塊。修改機器契約後用 `feature:sync` 重建摘要與接線。
