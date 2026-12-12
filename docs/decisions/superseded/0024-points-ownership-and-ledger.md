# 0024 組織獎勵積分由誰持有，如何確保一致？

**已採納設計方向 · 2026-12-12。** 使用者要求依 Points 設計及指定 Context 目錄直接在 work 實施。首批採非貨幣、組織發行及個人持有。具名操作、原子帳本與當前 IAM 資格為不變量；既有 Account Achievement、Finance、Repository 等不移交事實。

首批實作取捨：每組織一計畫，由有效 Owner 明示建立。Owner 可以向在籍成員發放、扣除及完整沖銷；本人與有效 Owner 可查閱在籍持有者帳本。保留交易且不允許負餘額。積分不轉讓、不兌現、不自動發放。兌換、有效期、離職後權利、角色分離及獎勵政策須另案。採納方向不代表全部驗收已成立。

[章程](../../../src/contexts/points/CONTEXT.md) · [模型](../../../src/contexts/points/model.md) · [驗收](../../../src/contexts/points/ports.md)

**已由 [0025](../README.md#decision-0025) 取代組織新發行權；原帳本保留唯讀。**
