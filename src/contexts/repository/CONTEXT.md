# Repository

Repository 是資源的來源歸屬與協作邊界。Issue 使用穩定 ID 與庫內編號。現行個人／組織授權由平台 Session 對應，具備 Repository 讀取權的組織成員可開立 Issue，有效 Owner 可指派、關閉或重開。

驗收：同庫兩次並行送出同一建立意圖時只留下同一 Issue。新意圖分配不同編號。不具管理權時不能變更工作狀態。Project 收錄及解除不改變 Issue 的來源庫或識別。

容器驗收：個人所有者或有效組織 Owner 由清單建立、改名和刪除空庫。每次成功後清單重新讀取，同一庫改名保留 ID，重新載入仍顯示新名稱。重複名稱、非 Owner 寫入或刪除仍含 Issue 的庫都被拒絕。刪除空庫後，清單與原 ID 的 Issue 查詢均無法取得該庫。

[Issue 規則](domain/issue/AGENTS.md) · [建立與管理契約](../../../docs/features/repository.manage-issue.md)

Repository 相關資源的交付狀態與新增能力驗收見[Repository 資源基準](../../../docs/architecture/repository-resource-baseline.md)。

頁面定位、導覽及接線入口見[Repository 頁面與導覽契約](../../../docs/architecture/repository-navigation.md)。

[設定摘要可見性](../../../docs/features/repository.set-visibility.md)後，訪客可從容器網址或[公開查詢](../../../docs/features/repository.read-public-container.md)讀取標題。來源內容、收錄及成員資料維持原有授權。

[所有權移轉](../../../docs/features/repository.transfer-repository.md)要求操作者同時管理來源與目的工作區。保留來源身分、文件版本及 Project Item，移轉後由新所有者決定是否重新公開。
