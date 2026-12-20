<a id="專案文件"></a>

# Project documentation

[Oracle Catalog](oracles/README.md) links the approved behavioral specifications to their executable tests.

Architecture documents explain how the system is organized, design documents explain trade-offs for specific capabilities, and development guides explain implementation and verification.

<a id="diagram-01"></a>

```mermaid
mindmap
  root((Documentation guide))
    Business decisions
      Source charters
      Operations and verification
    Design trade-offs
      Candidate models
      Activation criteria
    Implementation verification
      Development guides
      Test entry points
```

<a id="文件索引"></a>

## Documentation index

For LINE operations, start with the [decision owners](architecture/adr/0002-line-operation-authority.md), locate the [published contract](development/operations.md) and check the [invariant and executable case](oracles/integration/line-operations.md#invariants).

[Diagram guide](design/README.md#圖解導覽) traces flows for attendance, points, groups, or work planning. The [design index](design/README.md) links business questions to the current architecture, capability specifications, and candidate proposals.

| Task                                   | Existing entry points                                                                                                                                                                                                                                                                                                                                                                                         |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Product capabilities and user journeys | [Platform review MVP (proposal)](design/platform/review.md), [Context index](../src/contexts/README.md), [Page and route guide](../src/interfaces/app/pages/README.md), [Transport entry points](../src/interfaces/routes/README.md)                                                                                                                                                                                                |
| Architecture                           | [DDD × Hexagonal reference architecture](architecture/README.md), [Current architecture](development/architecture.md)                                                                                                                                                                                                                                                                                         |
| Domain model                           | [Organizational governance, resource management, and collaboration (candidate)](design/platform/domain-model.md)                                                                                                                                                                                                                                                                                              |
| Capability design                      | [LINE interaction](design/line/group/interaction.md), [Group message governance](design/line/group/message-policy.md), [Conversation transaction design](design/line/conversation/architecture.md), [Assignment notifications](design/collaboration/notification-threads.md), [Global resources](design/collaboration/global-resource-views.md), [Repository Insights](design/repository/insights/ui-spec.md) |
| Development                            | [Select guides and tools by task](development/README.md#任務路由矩陣)                                                                                                                                                                                                                                                                                                                                         |
| Operations                             | [Environment guide](../src/environments/README.md), [Firebase integration](../src/infrastructure/integrations/firebase/README.md), [GitHub workflow guide](development/workflow/github.md)                                                                                                                                                                                                                    |
| Technical reference                    | [API route inventory](../src/interfaces/routes/api/README.md), [Operation contracts](../src/core/operation/README.md), [Project commands and dependencies](../package.json)                                                                                                                                                                                                                                              |

<a id="repository-需求驅動的響應式視圖"></a>

### Repository demand-driven reactive views

[Design and synchronization contract](design/repository/reactive-views/README.md) · [Axioms and verification](design/repository/reactive-views/laws.md) · [Code, URL, and data paths](design/repository/reactive-views/paths.md)

<a id="文件安置與權威"></a>

## Documentation placement and authority

Source Contexts maintain business rules and delivery status. Lockfiles, project configuration, and code determine technical versions and execution procedures. Place cross-domain topics with their primary owner, and link directly to the source when another domain's decision is required. Create planned directories only when their documents exist.

<a id="圖表權威"></a>

## Diagram authority

Maintain source diagrams and derived inventories according to the [diagram ownership rules](development/tooling/mermaid.md).

<a id="維護與驗收"></a>

## Maintenance and verification

- Use kebab-case filenames. Use `README.md` as directory entry points and put local agent-specific rules in the nearest common parent's `AGENTS.md`.
- For authorized changes, update source specifications and affected references directly. Keep unresolved policies and activation criteria in the source charters; Git preserves history and rationale. Distinguish current, candidate, verified, and historical status. Changes in responsibility require corresponding verification evidence. Documentation references grant no deployment or production write permissions.
- Record the version, environment, commands, and scope of data, graphs, and test results. Identify conflicts or insufficient evidence and consult the source owner and implementation.
- When renaming, moving, or changing headings, check paths, anchors, and automation references. Keep the current architecture matrix, Operation guide, and API route inventory in their existing locations.
- Verify links, commands, and consistency of responsibilities against the [verification entry points](development/workflow/pnpm.md#驗收入口).

[業務決策與驗收索引](domain/README.md)
