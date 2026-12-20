# Compiler API, AST, and Factory

<a id="compiler-apiast-與-factory"></a>

In the pinned TypeScript 7 release, use `API.createSnapshot({ openProjects: [...] })` to obtain current project analysis state. This Snapshot is a Compiler API project state object unrelated to Upstash or other cloud environment snapshots. Use `project.program` for the native AST and diagnostics and `project.checker` for symbols and types. After worktree changes, refresh the project state or reopen the analysis and release resources you own.

Run this read-only example from the repository root with the pinned Node version. Replace the target file as needed and generate any required files and types first.

```sh
pnpm i18n:compile

node --input-type=module - <<'JS'
import { API } from 'typescript/sync'
import { isFunctionDeclaration } from 'typescript/ast/is'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const api = new API()
const config = resolve('tsconfig.json')
const file = resolve('src/interfaces/app/layouts/repository/repository-section.layout.tsx')
let snapshot
try {
  snapshot = api.createSnapshot({ openProjects: [config] })
  const project = snapshot.getConfiguredProject(config)
  if (!project) throw new Error('Project not found')
  const { program, checker } = project
  const source = program.getSourceFile(file)
  if (!source || source.text !== readFileSync(file, 'utf8')) {
    throw new Error('Source unavailable or stale')
  }
  const declaration = source.statements.find(isFunctionDeclaration)
  if (!declaration?.name) throw new Error('Named function not found')
  const symbol = checker.getSymbolAtLocation(declaration.name)
  const type = checker.getTypeAtLocation(declaration.name)
  if (!symbol || !type) throw new Error('Symbol or type unavailable')
  console.log({ symbol: symbol.name, hasType: Boolean(type) })
} finally {
  snapshot?.dispose()
  api.close()
}
JS
```

Define a project scan’s scope using `program.getRootFileNames()`, `program.getSourceFileNames()`, and the Git inventory of tracked files. Each covers a different set. Include additions, deletions, and renames from the current change. Distinguish product sources, tests, generated files, third-party code, and configuration. Traverse targets with `program.getSourceFile(file)`, `source.statements`, `node.forEachChild`, and Type Guards. Verify meaning with `checker.getSymbolAtLocation`, `checker.getTypeAtLocation`, and applicable type relationships. Even bidirectional assignability proves only type compatibility. Business equivalence requires separate evidence.

Query `program.getConfigFileParsingDiagnostics()`, `getProgramDiagnostics()`, `getGlobalDiagnostics()`, `getSyntacticDiagnostics()`, and `getSemanticDiagnostics()` as needed. Formal type verification still requires `pnpm typecheck` as described in the [TypeScript guide](../../standards/typescript.md).

Use AST Factory to create or update confirmed nodes. For example, update a static import’s moduleSpecifier with `createStringLiteral(newSpecifier, TokenFlags.None)` and `updateImportDeclaration(node, node.modifiers, node.importClause, literal, node.attributes)`. TokenFlags comes from `typescript/ast`. Confirm the edit scope with `isImportDeclaration`, `isStringLiteral`, and the resolved target module. Apply the smallest necessary text diff using the original node positions (`getStart(source)`, `end`). Avoid reprinting the whole file for a local update.

Factory constructs syntax. It cannot automatically infer business meaning, update other consumers, or guarantee preservation of comments and formatting. Resolve, diagnose, and verify new types, calls, exports, paths, and their runtime impact again.
