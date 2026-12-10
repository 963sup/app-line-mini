# 0012 哪些探索入口需要新的資料來源或索引？

**現行做法**　搜尋與瀏覽在查詢時取得可讀來源。全域搜尋涵蓋本人、所屬組織及其他帳戶直接授權的 Repository 摘要，且摘要授權只提供原本允許的名稱與定位。Explore 的根集合清冊為空。[來源授權驗收](../../../src/contexts/explore/tests/application/search/search-resources.test.ts)

**待決事項**　確認可按連結讀取的公開容器摘要是否也可被主動發現，以及首批 Topics 的指派規則、Collections 的策展責任與 Trending 的活動期間。

**定案依據**　請各入口的使用者提供實際查找旅程並確認來源事實。是否採用索引由查詢負載、來源覆蓋與撤權後重驗的證據決定。

## 裁決案例：用查詢需求判斷是否需要索引

請分別拿一個主題頁、一個策展集合及一份指定期間的熱門清單，列出內容由誰提供、排序需要哪些事實、即時查詢缺少什麼。若提議保存索引，再用一個剛轉為私有的資源說明：即使索引尚未更新，如何避免從標題、摘要或計數洩露內容？

## GitHub Explore 與 Search 的分工

Explore 組合可公開發現的 repository、來源 Topic 及精選入口。Topic 若支援，由 Repository 擁有其分類指派；Collections 應有明示策展者及選錄責任；Trending 是指定期間內可公開驗證活動的排名。Search 有查詢詞、類型、篩選與相符結果，逐資源按查詢者當前資格決定閱覽。兩者都重用來源閱讀契約，索引可加速候選定位，不能授權或揭露受限內容。需要權責方確認的部分是首個策展人及集合、可觀察的活動資料、排名窗口與結果粒度。[Explore](https://github.com/explore) · [Collections](https://github.com/collections) · [Trending](https://github.com/trending) · [GitHub Search](https://docs.github.com/en/search-github/getting-started-with-searching-on-github/about-searching-on-github) · [GitHub Topics](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/classifying-your-repository-with-topics)

[來源章程](../../../src/contexts/explore/CONTEXT.md) · [操作與驗收](../../../src/contexts/explore/ports.md) · [決策索引](../README.md)
