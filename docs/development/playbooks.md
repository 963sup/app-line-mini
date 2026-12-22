# Development playbooks

Choose one heading with a scope and goal. Consult the selected entries in [tasks](tasks.md), [prompts](prompt.md), [strategies](strategies.md), [tools](tools.md), [checks](checklists.md) and [report templates](templates.md) only as needed. Apply [repository execution guidance](workflow/codex.md#development-strategy-and-tooling) and the Definition of done. A shortcut grants no additional permissions.

```text
Execute docs/development/playbooks.md#architecture-review.
Scope: src/contexts/
Goal: Identify dependencies that bypass public contracts. Report findings only.
```

## Feature development

Codex shortcut `$feature-development` · [Skill](../../.agents/skills/feature-development/SKILL.md)

| Component | Reference                          |
| --------- | ---------------------------------- |
| Task      | Feature development                |
| Prompt    | Autonomous execution               |
| Strategy  | MVP, Strategic DDD, Tactical DDD   |
| Tools     | TypeScript Native, Playwright      |
| Verify    | Architecture, Security, Regression |
| Report    | Change report                      |

## Architecture governance

Codex shortcut `$architecture-governance` · [Skill](../../.agents/skills/architecture-governance/SKILL.md)

| Component | Reference                       |
| --------- | ------------------------------- |
| Task      | Architecture governance         |
| Prompt    | Autonomous execution            |
| Strategy  | Strategic DDD, Systems thinking |
| Tools     | Graphify, TypeScript Native     |
| Verify    | Architecture, Regression        |
| Report    | Change report                   |

## Autonomous refactoring

Codex shortcut `$autonomous-refactoring` · [Skill](../../.agents/skills/autonomous-refactoring/SKILL.md)

| Component | Reference                                     |
| --------- | --------------------------------------------- |
| Task      | Autonomous refactoring                        |
| Prompt    | Refactoring                                   |
| Strategy  | First principles, Occam's razor, Tactical DDD |
| Tools     | Graphify, TypeScript Native, Oracles          |
| Verify    | Type safety, Regression                       |
| Report    | Change report                                 |

## Deep code review

| Component | Reference                             |
| --------- | ------------------------------------- |
| Task      | Deep code review                      |
| Prompt    | Review only                           |
| Strategy  | Reverse engineering, Systems thinking |
| Tools     | Source search, TypeScript Native      |
| Verify    | Security, Architecture                |
| Report    | Review report                         |

## Bug investigation

Codex shortcut `$bug-investigation` · [Skill](../../.agents/skills/bug-investigation/SKILL.md)

| Component | Reference              |
| --------- | ---------------------- |
| Task      | Bug investigation      |
| Prompt    | Investigation          |
| Strategy  | Root cause analysis    |
| Tools     | Source search, Oracles |
| Verify    | Regression             |
| Report    | Bug report             |

## Performance optimization

| Component | Reference                     |
| --------- | ----------------------------- |
| Task      | Performance optimization      |
| Prompt    | Autonomous execution          |
| Strategy  | Pareto                        |
| Tools     | Playwright, TypeScript Native |
| Verify    | Performance, Regression       |
| Report    | Verification report           |

## Technical debt cleanup

| Component | Reference                   |
| --------- | --------------------------- |
| Task      | Technical debt cleanup      |
| Prompt    | Minimal change              |
| Strategy  | Occam's razor, Native first |
| Tools     | Source search, Graphify     |
| Verify    | Regression                  |
| Report    | Change report               |

## Oracle exploration

| Component | Reference           |
| --------- | ------------------- |
| Task      | Oracle exploration  |
| Prompt    | Investigation       |
| Strategy  | First principles    |
| Tools     | Oracles             |
| Verify    | Regression          |
| Report    | Verification report |

## Dependency upgrade

| Component | Reference                   |
| --------- | --------------------------- |
| Task      | Dependency upgrade          |
| Prompt    | Minimal change              |
| Strategy  | Native first                |
| Tools     | Context7, TypeScript Native |
| Verify    | Type safety, Regression     |
| Report    | Change report               |

## Documentation governance

Codex shortcut `$documentation-governance` · [Skill](../../.agents/skills/documentation-governance/SKILL.md)

| Component | Reference                |
| --------- | ------------------------ |
| Task      | Documentation governance |
| Prompt    | Autonomous execution     |
| Strategy  | Occam's razor            |
| Tools     | Source search            |
| Verify    | Documentation            |
| Report    | Change report            |

## Architecture review

| Component | Reference               |
| --------- | ----------------------- |
| Task      | Architecture review     |
| Prompt    | Review only             |
| Strategy  | Strategic DDD           |
| Tools     | Graphify, Source search |
| Verify    | Architecture            |
| Report    | Review report           |

## Codebase governance

Codex shortcut `$codebase-governance` · [Skill](../../.agents/skills/codebase-governance/SKILL.md)

| Component | Reference                          |
| --------- | ---------------------------------- |
| Task      | Codebase governance                |
| Prompt    | Autonomous execution               |
| Strategy  | First principles, Systems thinking |
| Tools     | Source search, TypeScript Native   |
| Verify    | Architecture, Regression           |
| Report    | Change report                      |
