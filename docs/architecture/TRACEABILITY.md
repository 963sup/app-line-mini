<a id="v3-證據與適用邊界"></a>

# V3 evidence and scope

<a id="已實測的參考行為"></a>

## Verified reference behaviors

Following Alistair Cockburn's [original Hexagonal Architecture article](https://alistair.cockburn.us/hexagonal-architecture/), the example targets replaceable inputs and outputs and core isolation. Test names below correspond to verify.py; execution records are in VERIFICATION.txt.

| ID         | Requirement and evidence                                                                                              | Scope                                                                                   |
| ---------- | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| HEX-01     | test_cli and test_memory_contract drive the same Submit directly through the CLI or tests                             | Two entry points                                                                        |
| HEX-02     | test_memory_contract and test_sqlite_contract run the same contract against both implementations                      | Same process; SQLite uses an in-memory database                                         |
| HEX-03     | test_imports checks static imports in six modules; test_isolation_and_immutability runs domain behavior independently | No analysis of dynamic loading, cross-process behavior or third-party package internals |
| D-11,12,16 | test_invalid_values, test_isolation_and_immutability and contract tests                                               | Identifier, quantity, empty order, duplicate submission                                 |
| D-13,17    | test_failed_write and contract tests                                                                                  | Failure raises errors; success returns a domain event; cross-service delivery untested  |
| CFG-01     | test_config, test_duplicate_key, test_schema_guards                                                                   | Actual YAML, duplicate keys, ten invalid selections                                     |
| DOC-01     | test_documentation                                                                                                    | Counts diagrams and index entries; Mermaid 11.12.2 was also rendered at delivery        |

<a id="ddd-設計審查索引--45-項"></a>

## DDD design review index · 45 items

Based on Eric Evans's [Domain-Driven Design Reference, 2015](https://www.domainlanguage.com/wp-content/uploads/2016/05/DDD_Reference_2015-03.pdf), using printed page numbers from its six-chapter contents. Pattern names and ordering follow the original [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); review questions are adaptations and extensions by this document, translated from Chinese. D identifiers use page numbers. This is a review entry point, not a mandate to implement every item. Apart from the verified portions above, applicability, exclusion rationale and evidence require manual determination for the specific project.

<a id="diagram-01"></a>

```mermaid
mindmap
    root((Review chapters and architecture diagrams))
        I Model implementation 01–02
        II Modeling building blocks 03–07
        III Evolving design 04, 08
        IV Boundary relationships 02
        V Core distillation 01
        VI Large-scale structure Whole project
```

| ID   | Chapter · Page | Item                              | Project review question                                                            |
| ---- | -------------- | --------------------------------- | ---------------------------------------------------------------------------------- |
| D-02 | I · 2          | Bounded Context                   | Which terms have this meaning only within Order?                                   |
| D-03 | I · 3          | Ubiquitous Language               | Do experts, tests and code use Submitted consistently?                             |
| D-05 | I · 5          | Continuous Integration            | Can changes to the same model be merged frequently and regression-tested?          |
| D-06 | I · 6          | Model-Driven Design               | Does submission in code express the business model?                                |
| D-07 | I · 7          | Hands-on Modelers                 | Do modelers inspect behavior and code directly?                                    |
| D-08 | I · 8          | Refactoring Toward Deeper Insight | How is the old model corrected after discovering acceptance does not mean payment? |
| D-10 | II · 10        | Layered Architecture              | Can input parsing, use cases, rules and persistence change independently?          |
| D-11 | II · 11        | Entities                          | Does an order retain its identifier after a status change?                         |
| D-12 | II · 12        | Value Objects                     | Are two OrderId values with the same value interchangeable?                        |
| D-13 | II · 13        | Domain Events                     | Are facts returned externally only after success?                                  |
| D-14 | II · 14        | Services                          | Is there a domain operation with no natural object owner?                          |
| D-15 | II · 15        | Modules                           | Do module names explain business responsibilities?                                 |
| D-16 | II · 16        | Aggregates                        | Which root rejects an empty order?                                                 |
| D-17 | II · 17        | Repositories                      | Can the use case load an aggregate without writing SQL?                            |
| D-18 | II · 18        | Factories                         | Are creation rules complex enough to require a separate factory?                   |
| D-20 | III · 20       | Intention-Revealing Interfaces    | Does submit express intent better than updateStatus?                               |
| D-21 | III · 21       | Side-Effect-Free Functions        | Does attempting submission preserve the original object?                           |
| D-22 | III · 22       | Assertions                        | At which entry point is invalid state rejected?                                    |
| D-23 | III · 23       | Standalone Classes                | Can Order operate independently without loading a database?                        |
| D-24 | III · 24       | Closure of Operations             | Does returning the same type from a status transition simplify reasoning?          |
| D-25 | III · 25       | Declarative Design                | Which rules can be declared as lists or conditions?                                |
| D-26 | III · 26       | Drawing on Established Formalisms | Are verified mathematical or state models available?                               |
| D-27 | III · 27       | Conceptual Contours               | Which rules change together and thus belong within the same boundary?              |
| D-29 | IV · 29        | Context Map                       | Do upstream and downstream positions match actual team responsibilities?           |
| D-30 | IV · 30        | Partnership                       | Are both parties willing to synchronize delivery and scheduling?                   |
| D-31 | IV · 31        | Shared Kernel                     | What is the minimal shared model scope and joint review procedure?                 |
| D-32 | IV · 32        | Customer/Supplier Development     | How are downstream needs included in upstream scheduling?                          |
| D-33 | IV · 33        | Conformist                        | Is accepting upstream language cheaper than translating it?                        |
| D-34 | IV · 34        | Anticorruption Layer              | How is an external Subject mapped to local identity?                               |
| D-35 | IV · 35        | Open-host Service                 | Do multiple downstream consumers need a stable public interface?                   |
| D-36 | IV · 36        | Published Language                | How does the OrderAcceptedV1 contract evolve?                                      |
| D-37 | IV · 37        | Separate Ways                     | Is independent implementation cheaper than integration?                            |
| D-38 | IV · 38        | Big Ball of Mud                   | Which existing tangled models must be isolated to prevent spread?                  |
| D-40 | V · 40         | Core Domain                       | Is order acceptance truly a competitive advantage?                                 |
| D-41 | V · 41         | Generic Subdomains                | Which capabilities can be procured directly?                                       |
| D-42 | V · 42         | Domain Vision Statement           | Can the team explain the value of acceptance in one sentence?                      |
| D-43 | V · 43         | Highlighted Core                  | Which rules deserve the greatest test density?                                     |
| D-44 | V · 44         | Cohesive Mechanisms               | Can generic calculations move out of core decisions?                               |
| D-45 | V · 45         | Segregated Core                   | Can the core evolve independently of external technology?                          |
| D-46 | V · 46         | Abstract Core                     | Is there a stable core abstraction across implementations?                         |
| D-48 | VI · 48        | Evolving Order                    | How does the overall structure adapt when the model changes?                       |
| D-49 | VI · 49        | System Metaphor                   | In which cases does the team's shared metaphor mislead?                            |
| D-50 | VI · 50        | Responsibility Layers             | Who owns business decisions at different levels?                                   |
| D-51 | VI · 51        | Knowledge Level                   | Which frequently changing rules require independent configuration models?          |
| D-52 | VI · 52        | Pluggable Component Framework     | What are the stable protocols and governance costs of replacing components?        |

## Strategic decision

Use the strategy snapshot to join an intent to scoped Laws, invariant text, calibration declarations and mutation identifiers. Record the commit and seed alongside the report. [ADR-0003](adr/0003-strategic-boundaries.md) · [Current and target map](../../src/contexts/domain-map.md)
