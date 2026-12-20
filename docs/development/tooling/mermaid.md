<a id="mermaid-圖表權威"></a>

# Mermaid diagram ownership

<a id="目錄級總覽"></a>

## Directory overviews

Each code directory listed in the catalog maintains one responsibility overview diagram under the fixed diagram-overview anchor in its own README.md. Parent and child directories own their respective diagram sources. The parent links to the child’s entry point without redrawing its diagram. Keep other Markdown files in the designated scope limited to essential responsibilities, business rules, proposed constraints, named contracts, sources, and verification. Consolidate architecture notes, specifications, plans, and open questions in each directory’s README. Keep CONTEXT.md, language.md, model.md, ports.md, AGENTS.md, specialized designs, and machine-readable inventories separate. Diagrams, directories, and condensed documentation must preserve business rules and authorization requirements.

The overviewDirectories setting in scripts/verify/verify-diagram-catalog.tool.ts determines which directories are in scope. GitHub Markdown is the source of truth. Do not duplicate the same Mermaid source in external editor accounts or other documents. Elsewhere, maintain the current repository-wide dependency diagrams, tooling diagrams, and design references in their existing source documents. Distinguish proposed designs from implemented behavior.

<a id="驗收"></a>

## Verification

Identify embedded diagrams by document path and the fixed anchor immediately preceding the diagram. Link each standalone Mermaid source from its owning document. PNG and Mermaid Chart are derived views.

Run `pnpm docs:diagrams` after changing diagram sources. Review the generated catalog diff. To check the existing catalog without writing files, run from the repository root:

```sh
node --input-type=module -e 'import { checkDiagramCatalog } from "./scripts/verify/verify-diagram-catalog.tool.ts"; checkDiagramCatalog(process.cwd())'
```

Compare the static dependency diagram with resolved edges separately. A matching catalog establishes index consistency only.

The Markdown AST can verify diagram identity and indexing. To verify Mermaid rendering and business semantics, inspect the rendered output and cross-check the source models, contracts, TypeScript Native LSP/AST, named acceptance checks, and applicable Oracles.
