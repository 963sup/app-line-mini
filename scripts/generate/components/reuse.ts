import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { basename } from 'node:path'
import { parseSync } from 'vite'
import { assertSafeTarget } from '../scaffold-files.ts'
import { checkComponentTypes } from './compiler.ts'

// Check whether the implementation can stand in for the selected catalog contract.
// A type-only export needs a witness too: a module's typeof contains only runtime exports.
export function checkReusableComponents(components: readonly { path: string; source: string }[]) {
  const files = new Map<string, string>()
  const entries: string[] = []
  for (const { path, source } of components) {
    assertSafeTarget(path)
    assert.ok(statSync(path, { throwIfNoEntry: false })?.isFile(), '找不到重用構件 ' + path)
    const implementation = readFileSync(path, 'utf8')
    const expected = parseSync(path, source)
    const actual = parseSync(path, implementation)
    if (expected.errors.length) throw expected.errors
    if (actual.errors.length) throw actual.errors
    const exported = actual.module.staticExports.flatMap((part) => part.entries)
    const witness = [source, "import * as $existing from './" + basename(path) + "'"]
    for (const entry of expected.module.staticExports.flatMap((part) => part.entries)) {
      const name = entry.exportName.name
      const local = entry.localName.name
      assert.ok(name && local, '模板需要具名匯出 ' + path)
      assert.ok(
        exported.some((part) => part.exportName.name === name && (entry.isType || !part.isType)),
        path + ' 的重用契約需要公開匯出 ' + name,
      )
      if (!entry.isType) {
        witness.push('export const $check' + name + ': typeof ' + local + ' = $existing.' + name)
        continue
      }
      const declarations = expected.program.body.map((node) =>
        node.type === 'ExportNamedDeclaration' ? node.declaration : node,
      )
      const declaration = declarations.find(
        (node) =>
          (node?.type === 'TSInterfaceDeclaration' || node?.type === 'TSTypeAliasDeclaration') &&
          node.id.name === local,
      )
      assert.ok(
        declaration?.type === 'TSInterfaceDeclaration' ||
          declaration?.type === 'TSTypeAliasDeclaration',
        '模板缺少型別宣告 ' + local,
      )
      const params = declaration.typeParameters
      const generics = params ? source.slice(params.start, params.end) : ''
      const args = params
        ? '<' + params.params.map((param) => param.name.name).join(', ') + '>'
        : ''
      witness.push(
        'export function $check' +
          name +
          generics +
          '(value: $existing.' +
          name +
          args +
          '): ' +
          local +
          args +
          ' { return value }',
      )
    }
    // Keep the virtual source beside the implementation so relative type dependencies resolve.
    const suffix = path.endsWith('.tsx') ? '.tsx' : '.ts'
    const entry = path + '.$contract-' + entries.length + suffix
    files.set(path, implementation)
    files.set(entry, witness.join('\n'))
    entries.push(entry)
  }
  checkComponentTypes(files, entries, '重用構件的型別與目錄契約不符')
}
