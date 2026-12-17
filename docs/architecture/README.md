# DDD × Hexagonal Architecture · V3

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A["業務詞彙界定邊界"] --> B["選元件並檢查欄位"]
    B --> C["驗證設定"]
    B --> D["分別啟動 memory 與 sqlite"]
    D --> E["兩次皆應輸出 Submitted A1 x 2"]
```

[離線八圖](Atlas.html)（03 可橫捲） · [參考架構](ARCHITECTURE.md) · [ADR](adr/0000-adr-template.md) · [證據](TRACEABILITY.md) · [目錄](COMPONENTS.md) · [選型](architecture.yaml) · [Schema](architecture.schema.json)

合併[規則](AGENTS.md)時保留原專案指示。在解壓目錄使用 Python 3.10+，範例只需標準庫，驗證器另需兩個套件。

```sh
python example/bootstrap.py memory
python example/bootstrap.py sqlite
python -m pip install -r requirements.txt
python verify.py
```

每次使用全新草稿及暫存資料。紀錄見 VERIFICATION.txt。YAML 不生成程式或切換 Adapter，驗證僅涵蓋設定與範例，新專案須另接測試。
