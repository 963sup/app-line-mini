# app-line-mini

## Product vision

The platform uses GitHub as its primary collaboration semantic reference for enterprise governance, operations (ERP), knowledge management and document versioning across LINE and Telegram. It preserves applicable semantics directly and adapts only what the business purpose requires. Software-development-specific uses are out of scope, not reusable collaboration mechanisms. See [product alignment](docs/development/foundations/product-alignment.md). TanStack Start powers the application. Firebase provides authentication, storage and infrastructure.

## Governance

[Product scope and open decisions](PRD.md) · [Shared vocabulary](GLOSSARY.md) · [Ownership](ARCHITECTURE.md) · [Acceptance scenarios and design](SPEC.md) · [Domain models and invariants](docs/domain/README.md)

## Current implementation

Members collaborate through the LINE MINI App or LINE chat via the Messaging API. The system authorizes each member individually based on source eligibility.

The application follows Domain-Driven Design (DDD) and Hexagonal Architecture. Pages, Server Functions, HTTP, and chat integrate through capability contracts.

[Current architecture · Overall dependency graph](docs/development/architecture.md#整體依賴圖)

![Members, enterprise operations platform, LINE, and Firebase Auth](docs/design/diagrams/c4/C4Context.png)

[Mermaid source · C4Context](docs/design/diagrams/c4/C4Context.mmd)

[Repository-wide Mermaid diagram catalog](docs/design/diagrams/catalog.md) · [Diagram guide](docs/design/README.md#圖解導覽) covers current flows, candidate designs, and verification cases.

<a id="快速開始"></a>

## Quick start

Prepare Git, Bash, Node.js 26, Java 21+, and the pnpm version declared in `package.json`. Firebase CLI is installed with project dependencies.

```sh
git clone https://github.com/963sup/app-line-mini.git
cd app-line-mini
pnpm install --frozen-lockfile
```

See the [environment configuration template](.env.example) for real-device development and deployment variable names.

Start the required services separately following the [local LINE development steps](docs/development/integrations/line/README.md#本機開發), then open the Local URL displayed by Vite and sign in with a local test account. The first observable account use case is `POST /api/account/read-account`. [Implementation](src/contexts/governance/application/organization-read-account.query.ts)

<a id="專案結構與文件導覽"></a>

## Project structure and documentation guide

| Task                                                  | Start here                                                            |
| ----------------------------------------------------- | --------------------------------------------------------------------- |
| Locate pages, use cases, or technical implementations | [Source responsibility matrix](src/README.md#職責矩陣)                |
| Confirm business rules and delivery status            | [Domain documentation index](src/contexts/README.md#領域文件閱讀索引) |
| Consult architecture, design, and operations          | [Documentation index](docs/README.md)                                 |
| Choose development tools and verification methods     | [Development guide](docs/development/README.md)                       |

Localization messages and configuration are in `messages/` and `project.inlang/`. Platform simulations live in `mocks/` and commands in `scripts/`. Archived test links describe prior scenarios and provide no evidence of current coverage. CI and Codex settings are in `.github/` and `.codex/`.

<a id="規範與閱讀順序"></a>

### Rules and reading order

Read the repository root `AGENTS.md` first. Nested AGENTS add constraints; nested READMEs explain local responsibilities and entry points. Follow affected paths and source owners, not every sibling directory.

<a id="開發入口"></a>

## Development entry points

Before adding or extending HTTP/RPC entry points, check the [operation inventory](docs/development/operations.md#按意圖前綴查閱清冊) for the same intent. Use `pnpm scaffold:operation` when a new entry point is needed.
