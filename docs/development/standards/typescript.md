# TypeScript

Use the native TypeScript 7 compiler pinned by the project for type checking. `pnpm typecheck` runs `tsc` with the `noEmit` setting from the root `tsconfig.json`. It directly includes TypeScript and TSX files in src, tests, mocks, and scripts, along with the root Vite and Playwright configuration files. Vite builds the runtime artifacts.

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Issue{"Which entry point fails to resolve the module?"}
    Issue -->|tsc| Compiler["pnpm exec tsc --noEmit --traceResolution"]
    Issue -->|Vite| Build["Check resolve.tsconfigPaths and plugins"]
    Issue -->|Direct execution in Node| Node["Check file extensions and resolution conditions using the original command"]
    Compiler -->|Check the failing import and package conditions| Alias["Check paths in tsconfig"]
    Build --> Alias
    Alias --> Check["Rerun type checks and test the affected entry points"]
    Node --> Check
```

Type checking uses the compiler’s built-in `incremental` mode and stores the `.tsbuildinfo` file at `.data/dev/typecheck.tsbuildinfo` in the current worktree. The compiler rechecks files as inputs and dependencies change. Keep the full `include` scope and never rely on the cache alone as proof that checks passed. To rule out stale incremental state, first confirm that no other type check is running in the same worktree, then run a full check with `pnpm exec tsc --incremental false`.

1. Check the installed version with `pnpm exec tsc --version`. Use `pnpm exec tsc --showConfig` to inspect the effective configuration or `--listFilesOnly` to list included files.
2. Trace type errors through declarations, actual values, and call sites. Use the [LSP](../tooling/typescript-native-lsp.md) to inspect symbols.
3. This repository uses `moduleResolution: "Bundler"`. TypeScript resolves `@/` through `paths`, and Vite reads those mappings through `resolve.tsconfigPaths`. When Node runs TypeScript directly, it strips types and resolves modules independently of `tsconfig.json`. Verify each entry point with the actual Node command. Consult the configuration file for React JSX settings, strict mode, and file coverage. See [TypeScript support in Node 26](https://nodejs.org/dist/latest-v26.x/docs/api/typescript.html).
4. After changing public types or import boundaries, run `pnpm typecheck` and test affected consumers. For dependencies across Contexts, also run the [AST architecture checks](../verification/ast.md). For changes to the browser–server boundary, also verify the [bundle](../stack/vite.md).

[TypeScript configuration](../../../tsconfig.json) · [Lockfile](../../../pnpm-lock.yaml) · [TypeScript 7 release notes](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/) · [TSConfig reference](https://www.typescriptlang.org/tsconfig/)

<a id="註釋與風格規範"></a>

## Comments and style guidelines

This section applies to all TypeScript and JavaScript maintained in this repository, including tests, scripts, and configuration files. Third-party and generated files do not require rewrites. The repository-wide commenting requirements also apply to other languages.

- [Google Code Review](https://google.github.io/eng-practices/review/reviewer/looking-for.html) — Review design, functionality, complexity, tests, naming, comments, and consistency. Implementation comments explain nonobvious decisions, constraints, or algorithms. API documentation describes the API’s purpose and how it behaves in use. Update stale comments when changing the code.
- [TSDoc](https://tsdoc.org/) — Document public TypeScript APIs with `/** ... */` comments. Start with a summary and use tags such as `@param`, `@returns`, `@throws`, `@remarks`, and `@example` where appropriate. Avoid repeating information already expressed by the type system or claiming undocumented exceptions or guarantees without evidence.
- [Google TS/JS Style Guide](https://google.github.io/styleguide/tsguide.html) — Follow the applicable guidance on naming, type safety, modules, comments, and readability. Where external guidance explicitly conflicts with the project’s pinned Oxfmt, Oxlint, or TypeScript settings or its architectural decisions, the project takes precedence. External guidance alone cannot expand permissions or change published contracts. Write clear comments that follow the language conventions of the existing documentation.

Before committing, check that all required comments are present, accurately reflect the implementation and contracts, and use appropriate TSDoc syntax. Run the relevant checks when changes affect types or generated contracts. Avoid meaningless comments and unrelated formatting churn.

<a id="函式命名與領域語意"></a>

## Function naming and domain semantics

Identify the outcome callers rely on. Choose terms based on the [authoritative domain](../../../src/contexts/domain-map.md), how the operation handles missing values and rejection, and its side effects. Names should make sense even when imported individually. Use the source domain’s vocabulary for named operations and keep implementation details in the Adapter. Use the following tables during review. Never infer authorization or writes from a prefix alone.

| Source     | Terminology and distinctions                                                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| IAM        | Identity, rosters, bindings, and eligibility for governance roles. Make the event time explicit when checking capabilities, as in `isLineCapabilityActiveAt`. |
| Project    | Task, ProjectItem, ProjectField. Completed Tasks can remain in scope. `isRetainedTask` excludes deleted or transferred items.                                 |
| Repository | Issue, Branch, Commit, PullRequest. A repository’s eligibility for group dispatch does not imply that the recipient has passed verification.                  |
| Resource   | Staffing sessions, budgets and expense reconciliation, file versions, and item custody. Distinguish needs, proposals, commitments, and posted results.        |

| Verbs                              | Selection criteria                                                                                                                                                                                                                                                  |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| get / find / read / fetch / load   | Use get for an existing value, find for a single result that may be absent, read for access under a source contract, fetch for remote retrieval, and load to retrieve and prepare data for use. Types and contracts define how to handle missing values and errors. |
| list / search / query              | Use list to enumerate a range or page, search to find matches by criteria, and query to express a query specification or run a query. Use searchPublicProfileSummaries for account keyword searches that return multiple summaries.                                 |
| create / add / register            | Use create to establish a new identity, add to join an existing collection or relationship, and register to complete enrollment or registration.                                                                                                                    |
| update / change / modify           | Use update for fields, change for a named business transition, and modify only for a general modification contract. Prefer specific verbs such as approve, archive, or transfer when applicable.                                                                    |
| delete / remove / revoke           | Use delete to end an object’s lifecycle or leave a tombstone, remove to drop a member or link, and revoke to withdraw eligibility or authorization.                                                                                                                 |
| save / persist / store             | Use save for edited results, persist to emphasize durability, and store for placement in a specific medium. Give distinct names to submitting an application, approving it, and disbursing funds.                                                                   |
| check / validate / verify / assert | A check can return reasons for a decision. Use validate to test input constraints, verify to confirm a source or credential, and assert to halt when a precondition fails. A require operation can throw on failure and return the required value on success.       |
| build / make / generate            | Use build to assemble a structure, make for a simple factory, and generate to produce a new value or sequence according to rules. Generating a candidate does not imply that it has been committed.                                                                 |
| map / convert / transform          | Use map for field mappings or projections, convert for changes in representation or business type, and transform for multistep data transformations. Retain specific domain terms for formal transitions.                                                           |
| handle / execute / process         | Use handle to receive an event or request, execute to run a named command, and process to advance work or a batch. Include the name of the event, job, or input.                                                                                                    |
| is / has / can / should            | Use is for state, validity, or a type guard, has for existence or possession of a required property, can for eligibility to act, and should for a policy choice. Keep verbs such as matches, owns, and exists when they read naturally as predicates.               |

For Port methods such as read, save, and list, the receiver can provide the full context. Preserve compatibility with public exports, object keys, serialized values, and SDK conventions. When a more precise internal name is useful, preserve the original name with an explicit alias at the existing contract boundary and avoid duplicating the implementation. For renames across files, follow the [native semantic tooling workflow](../tooling/typescript-native-lsp.md) to check definitions, references, re-exports, and call sites.
