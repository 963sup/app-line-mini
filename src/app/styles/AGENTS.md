# styles

- **Responsibility**　提供應用全域樣式。
- **Ownership**　Tailwind 掃描、設計 token、全域樣式。
- **Boundary**　全域設計 token 與基底放本層，功能專用樣式跟隨頁面或 Feature。
- **Dependencies**　樣式套件及平台字體。
- **Public API**　globals.css。
- **Placement**　需要跨頁一致的樣式。
- **Naming**　依樣式用途。
- **Runtime**　Vite CSS。
- **Verification**　`pnpm exec prettier --check src/app/styles`，樣式變更另驗證建置及受影響畫面。
