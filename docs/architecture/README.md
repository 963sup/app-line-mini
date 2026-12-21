# DDD × Hexagonal Architecture · V3

[Decision identity, authority and evidence](adr/0006-semantic-evidence.md)

[資源決策、交易與驗證邊界提案](adr/0011-resource-boundaries.md)

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A["Business vocabulary defines boundaries"] --> B["Select components and check fields"]
    B --> C["Validate configuration"]
    B --> D["Run the in-memory and SQLite examples separately"]
    D --> E["Both should print Submitted A1 x 2"]
```

[Eight offline diagrams](Atlas.html) (03 scrolls horizontally) · [Reference architecture](ARCHITECTURE.md) · [ADR](adr/0000-adr-template.md) · [Evidence](TRACEABILITY.md) · [Catalog](COMPONENTS.md) · [Selection](architecture.yaml) · [Schema](architecture.schema.json)

Preserve existing project instructions when merging the [rules](AGENTS.md). Use Python 3.10+ in the extracted directory. The example requires only the standard library; the verifier requires two additional packages.

```sh
python example/bootstrap.py memory
python example/bootstrap.py sqlite
python -m pip install -r requirements.txt
python verify.py
```

Each run uses a new draft and temporary data. See VERIFICATION.txt for the record. YAML neither generates code nor switches Adapters. Verification covers only the configuration and example; new projects need their own tests.

## Strategic decision

Start with the product outcome. Trace rejection authority before selecting an integration pattern. [ADR-0003](adr/0003-strategic-boundaries.md) · [Current and target map](../../src/contexts/domain-map.md)

[Trace decision authority, model scope, source facts and verification](adr/0009-decision-trace.md)
