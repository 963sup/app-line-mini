# 0005 何種內容用途需要獨立保管與重用？

[0022](../README.md#decision-0022) 已採納純文字獨立公告及撤回。本案其餘範圍依下文持續裁決。

**現行做法**　庫內可重用的原檔由 Content File Revision 持有，見 [0023](../README.md#decision-0023)。群聊附件的解析授權只涵蓋當次政策允許的用途。

**待決事項**　先選定需要獨立保管的內容用途與保管方，再核定取得、發布、再利用、保存期限、保留約束與清除權。

**定案依據**　請保管人與引用方提供一個文字、結構化內容、媒體或檔案的實際再利用旅程，指出來源現有生命週期的缺口，以及來源撤權後各方仍可保留的版本與理由。

## 裁決案例：同一附件用於兩種目的

群組成員上傳 PDF 供文字解析，另一個團隊想長期引用原檔。請分別判定解析、取得原檔、跨團隊引用與保存所需的授權。若上傳者收回訊息但仍有保存義務，誰可以讀取、期限從何日起算、誰有權解除保留並執行清除？

## Content 的業務邊界

內容先按用途和生命週期定位。庫內 Wiki、Discussion 與 Issue 內容由 Repository 管理，File Revision 由 Content 管理；個人 Gist 由 Account 管理；Project 草稿、Interaction 訊息與解析結果、Knowledge 的驗證主張分別由其來源維護。可重用的內容資產可以是文字、結構化內容、媒體或檔案。是否建立 Content 資產取決於有沒有明示接收與版控責任、再利用契約、可見性和保存承諾。

| 能力 | 所有權與政策 |
| --- | --- |
| 取得、建立、編輯、版控 | 目標範圍的保管者驗證來源許可；同資產追加版次，固定引用繼續指向原版 |
| 發布、揭露、引用、重用 | 內容來源判定版次與讀權，消費者管理引用與使用目的 |
| 轉換、預覽、解析、搜尋 | 衍生物回指資產、版次及方法，來源撤權即停止揭露 |
| 保存、歸檔、撤銷、清除 | 保管方處理保存義務；新增保存承諾與開始清除在同一資產邊界競爭 |

待確認的是第一個具獨立保管責任的內容用途、保管方、可授權再利用範圍及保存規則。[GitHub Wiki](https://docs.github.com/en/communities/documenting-your-project-with-wikis/about-wikis) · [GitHub Gists](https://docs.github.com/en/get-started/writing-on-github/editing-and-sharing-content-with-gists/creating-gists)

[來源章程](../../../src/contexts/content/CONTEXT.md) · [操作與驗收](../../../src/contexts/content/ports.md) · [決策索引](../README.md)
