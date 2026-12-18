import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { API, SymbolFlags } from 'typescript/sync'
import { createFileSystemLayer } from 'typescript/fs'
import { SyntaxKind } from 'typescript/ast'
import type { Node } from 'typescript/ast'
import {
  isCallExpression,
  isExportSpecifier,
  isFunctionDeclaration,
  isIdentifier,
  isImportSpecifier,
  isShorthandPropertyAssignment,
} from 'typescript/ast/is'

const [file, from, to, ...options] = process.argv.slice(2)
const option = options.at(0)
const digest = options.at(1)
const rest = options.slice(2)
if (
  !file ||
  ![from, to].every((s) => s && /^[a-zA-Z_$][\w$]*$/.test(s)) ||
  from === to ||
  rest.length ||
  (option !== undefined && (option !== '--apply' || !digest))
) {
  throw Error('Usage: pnpm refactor:rename <file> <from> <to> [--apply <sha256>]')
}
const config = resolve('tsconfig.json')
const tracked = new Set(execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0'))
const read = (path: string) => readFileSync(path, 'utf8')
function verifyPath(path: string) {
  if (
    !tracked.has(path) ||
    !/\.tsx?$/.test(path) ||
    /\.(d|gen)\.ts$/.test(path) ||
    realpathSync(path) !== resolve(path) ||
    lstatSync(path).nlink !== 1
  ) {
    throw Error('Unsafe or untracked target: ' + path)
  }
}
verifyPath(file)
type Change = { path: string; before: string; after: string; offsets: Array<number> }

/** Resolve references to the exported function using the configured project. */
function analyze() {
  const api = new API()
  try {
    using snapshot = api.createSnapshot({ openProjects: [config] })
    const project = snapshot.getConfiguredProject(config)
    if (!project) throw Error('Missing tsconfig project')
    const { program, checker } = project
    const declarations = program
      .getSourceFile(resolve(file))
      ?.statements.filter((n) => isFunctionDeclaration(n) && n.name?.text === from)
    const fn = declarations?.[0]
    if (
      declarations?.length !== 1 ||
      !fn ||
      !isFunctionDeclaration(fn) ||
      !fn.name ||
      !fn.modifiers?.some((m) => m.kind === SyntaxKind.ExportKeyword) ||
      fn.modifiers.some((m) => m.kind === SyntaxKind.DefaultKeyword)
    ) {
      throw Error('Expected one named exported function: ' + from)
    }
    const name = fn.name
    const target = checker.getSymbolAtLocation(name)
    if (!target) throw Error('Missing symbol')
    const changes: Array<Change> = []
    const paths = program
      .getSourceFileNames()
      .map((p) => relative('.', p))
      .sort()
    for (const path of paths) {
      if (path.split('/').includes('node_modules') || !/\.([cm]?ts|tsx)$/.test(path)) continue
      const before = read(path)
      if (!before.includes(from) && !before.includes('\\u')) continue
      const source = program.getSourceFile(resolve(path))
      if (!source || source.text !== before) throw Error('Stale source: ' + path)
      const offsets: Array<number> = []
      const collisions: Array<number> = []
      const visit = (node: Node, parent: Node): void => {
        if (isIdentifier(node)) {
          if (node.text === to) collisions.push(node.getStart(source))
          if (node.text === from) {
            const symbol = isShorthandPropertyAssignment(parent)
              ? checker.getShorthandAssignmentValueSymbol(parent)
              : checker.getSymbolAtLocation(node)
            if (
              symbol &&
              (symbol.flags & SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol) ===
                target
            ) {
              const specifier = isImportSpecifier(parent) || isExportSpecifier(parent)
              if (
                node !== name &&
                !(specifier && !parent.propertyName) &&
                !(isCallExpression(parent) && parent.expression === node)
              ) {
                throw Error('Unsupported reference: ' + path + ' at ' + node.end)
              }
              offsets.push(node.getStart(source))
            }
          }
        }
        node.forEachChild((child) => visit(child, node))
      }
      visit(source, source)
      if (!offsets.length) continue
      verifyPath(path)
      if (collisions.length) throw Error('Name collision: ' + path + ' at ' + collisions[0])
      let after = before,
        limit = before.length
      for (const start of offsets.sort((a, b) => b - a)) {
        const end = start + from.length
        if (start < 0 || end > limit || before.slice(start, end) !== from)
          throw Error('Invalid span: ' + path)
        after = after.slice(0, start) + to + after.slice(end)
        limit = start
      }
      changes.push({ path, before, after, offsets })
    }
    if (!changes.some((c) => c.path === file)) throw Error('Missing declaration edit')
    return changes
  } finally {
    api.close()
  }
}

/** Verify proposed contents in a filesystem layer before the first write. */
function validate(changes: Array<Change>) {
  const overlay = new Map(changes.map((c) => [resolve(c.path), c.after]))
  const api = new API()
  try {
    using snapshot = api.createSnapshot({
      openProjects: [config],
      fileSystem: createFileSystemLayer([...overlay]),
    })
    const program = snapshot.getConfiguredProject(config)?.program
    if (!program) throw Error('Missing project')
    for (const [path, text] of overlay) {
      if (program.getSourceFile(path)?.text !== text) throw Error('Overlay mismatch: ' + path)
    }
    const errors = [
      ...program.getConfigFileParsingDiagnostics(),
      ...program.getProgramDiagnostics(),
      ...program.getGlobalDiagnostics(),
      ...program.getSyntacticDiagnostics(),
      ...program.getSemanticDiagnostics(),
    ]
    if (errors.length)
      throw Error(
        errors.map((e) => [e.fileName, e.pos, 'TS' + e.code, e.text].join(' ')).join('\n'),
      )
  } finally {
    api.close()
  }
}

const changes = analyze()
const hash = createHash('sha256')
  .update(JSON.stringify([file, from, to, changes]))
  .digest('hex')
if (option && digest !== hash) throw Error('Stale plan; preview again')
validate(changes)
for (const { path, before, offsets } of changes) {
  for (const start of offsets) {
    const line = before.slice(0, start).split('\n').length
    console.log(path + ':' + line + ' @' + start + ' ' + from + ' -> ' + to)
  }
}
console.log('SHA256 ' + hash)
if (option) {
  for (const { path, before } of changes) {
    verifyPath(path)
    if (read(path) !== before) throw Error('Stale source: ' + path)
  }
  for (const { path, after } of changes) writeFileSync(path, after)
}
