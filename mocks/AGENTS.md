# 模擬環境與測試資料

- **MUST** LINE 模擬器使用正式請求、回應與原始本文驗簽協定，只使用合成 fixture 與測試帳號；模擬服務失敗時終止，寫入種子前核對 Auth、Firestore、Storage 均為 loopback Emulator。[環境檢查](firebase/require-emulators.ts)
- **MUST NOT** 預載有效權杖。
