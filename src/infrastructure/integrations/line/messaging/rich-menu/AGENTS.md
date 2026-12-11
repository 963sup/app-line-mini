# LINE Rich Menu

- **MUST** 發布前驗證定義、圖片、熱區及 Alias；上傳圖片後寫 Alias，從 LINE 讀回每個 Alias 指向正確選單才切換預設，重送沿用同一版本。
- **MUST** 確認新版預設與 Alias 後，只清理由本發布器管理且沒有任何 Alias 引用的舊選單，再讀回狀態。[發布接線](../../../../../../.github/workflows/rich-menu.yml)
