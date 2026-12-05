import assert from 'node:assert/strict'
import { posix } from 'node:path'
import { components } from './catalog.ts'
export { assertSafeTarget } from '../scaffold-files.ts'

export type ComponentOwner = 'context' | 'integration'

export function ownerDirectory(scope: ComponentOwner, owner: string) {
  assert.ok(scope === 'context' || scope === 'integration', '所有者類型須為 context 或 integration')
  assert.ok(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(owner), '所有者名稱須為 kebab-case：' + owner)
  return posix.join('src', scope === 'context' ? 'contexts' : 'integrations', owner)
}

export function planComponent(scope: ComponentOwner, owner: string, kind: string, name: string) {
  const root = ownerDirectory(scope, owner)
  assert.ok(Object.hasOwn(components, kind), '未登記的構件：' + kind)
  assert.ok(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(name), '構件名稱須為 kebab-case：' + name)
  const definition = components[kind]
  const expected = definition.owner ?? 'context'
  assert.equal(scope, expected, kind + ' 應屬於 ' + expected)
  const symbol = name
    .split('-')
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join('')
  const path = posix.join(root, definition.directory, name + (definition.extension ?? '.ts'))
  const source =
    definition.source.replaceAll('{{Name}}', symbol).replaceAll('{{name}}', name).trim() + '\n'
  return { path, source, definition, symbol }
}
