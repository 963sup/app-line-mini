# Contract 通用語言

Contract Item ID 在一份合約內識別標的；issueNumber 是庫內定位，追溯時解析為穩定 issueId。delivery 與 acceptance 分別是標的的交付及驗收條件文字，均選填；空字串表示未記載，不是履約或驗收判定。履約驗收結果另有目標模型。

| 詞彙 | 意義 |
|---|---|
| Contract | 具有穩定身分、歸屬唯一 Repository 的履約約定。 |
| Contract Item | 歸屬一份 Contract 的可交付、可驗收標的。 |
| 登錄 | 將已生效的約定、一項或多項履約標的與固定證據版本保存為首個生效基準。 |
| 生效基準 | 可供事後追溯的當事人、條款、標的與證據引用。 |
| 證據版本 | 同庫 File Revision 的識別。檔案新增版本後，既有引用仍指向登錄時的版本。 |
| 當事人 | 約定中的權利義務主體。平台治理權限由來源 Repository 判定。 |
| 履約驗收（目標） | 依生效基準判定交付是否滿足允收條件，具有獨立的權限與生命週期。 |

生效基準與修訂的實作語意及來源規則見[業務模組](domain/contract/contract.ts)與[章程](CONTEXT.md)。

**生效基準的證據**用 fileId 與 revisionId 配對定位；**工作追溯**以合約內標的和穩定 Issue 身分定位。後者可解除，先前登錄的基準仍可重讀。

**基準（Baseline）**是合約指定版次上的條款、標的與證據引用集合。**Evidence** 是固定 File Revision 之引用值；**Issue Trace** 是標的與來源工作的可撤除配對，配對變動不產生基準。
