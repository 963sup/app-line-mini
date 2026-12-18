<a id="ddd--hexagonal-architecture-實作規則"></a>

# DDD × Hexagonal Architecture implementation rules

<a id="實作"></a>

## Implementation

- **MUST** Define Bounded Contexts by ubiquitous language and business authority; document upstream and downstream contracts and consistency boundaries. Use ADRs for major choices, distinguishing target, migration and verified states.
- **MUST** Use the domain's ubiquitous language. Implement only required behaviors and details. Avoid empty directories, placeholder classes and a separate file for every noun.
- **MUST** Driving Adapters validate sources, parse protocols and map identity and intent. Inbound Ports define only inputs, outputs and errors of named use cases. Entry points must not access databases directly.
- **MUST** Application coordinates use cases, authorization and transactions. Domain owns business rules and invariants and remains independent of frameworks, SDKs, databases and transport models.
- **MUST** Define an Outbound Port in the core layer that consumes the contract. Driven Adapters implement it. If RepositoryInterface already represents Repository, define only one interface.
- **MUST** Wire dependencies in the Composition Root. Avoid cyclic references and direct access to another Context's aggregates or tables.
- **MUST** Do not introduce CQRS, Saga, Event Sourcing, Outbox or DI Container unless selected. If requirements necessitate additional architecture choices, identify gaps and impacts.

<a id="開始前"></a>

## Before starting

- **MUST** Read ARCHITECTURE.md, COMPONENTS.md and architecture.yaml in this directory and identify the affected Bounded Contexts.
- **MUST** Use architecture.yaml only to determine the selected scope of the Order example. For the production system, follow docs/development/architecture.md and source contracts. Candidates in catalogs and diagrams are not automatically enabled.
- **MUST** Check component identifiers, duplicates and required contracts by layer. For unknown names or conflicting settings, identify the field and minimal correction without guessing business decisions.
- **MUST** When the user explicitly changes a choice, update configuration and dependent documentation together. Deselection does not authorize deletion of existing code.

<a id="驗證與交付"></a>

## Verification and delivery

- **MUST** Run the project's existing formatting, build and test processes applicable to the change. Cover domain invariants, use case failure paths and affected Adapter contracts.
- **MUST** Check that the core has no new direct infrastructure dependency. Report selected components, changes, test results and unverified items.

<a id="v3-驗收"></a>

## V3 acceptance

- **MUST** Read TRACEABILITY.md first and distinguish mechanically checkable constraints from assumptions requiring business confirmation.
- **MUST** Run python verify.py. When extending options, update COMPONENTS.md and architecture.schema.json together and add positive and negative tests.
- **MUST** Treat example/ as the Order baseline. When applying it to another project, retain its test baseline and add import restrictions and contract tests for that project. Passing the example does not establish that the production system passes.
- **MUST** Merge applicable rules into any existing AGENTS.md while preserving existing project instructions. Do not automatically overwrite project configuration with reference documents.
