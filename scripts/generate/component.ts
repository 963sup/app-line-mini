import assert from 'node:assert/strict'
import { existsSync, realpathSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { verifyArchitecture } from '../verify/architecture.ts'
import { components, componentDecision } from './components/catalog.ts'
import { ownerDirectory, planComponent } from './components/plan.ts'
import { componentMatrix } from './components/matrix.ts'
import {
  assertPrivateContractOwnership,
  generatePublicContract,
  withContractOwnership,
} from './components/public-contract.ts'
import { writeScaffoldFiles } from './scaffold-files.ts'

const usage =
  'pnpm component:new <context|integration> <owner> <kind> <name> [<kind> <name> ...]；--public <owner> <kind> <name> 公開型別契約；<kind> <name> --implements <port-kind> <port-name> 綁定輸出埠；--list 列出構件；--describe <kind> 查看契約；--matrix 輸出驗收矩陣'
const [mode, owner, ...pairs] = process.argv.slice(2)
if (mode === '--list' && !owner) {
  for (const [kind, definition] of Object.entries(components)) {
    console.log(
      [kind, definition.owner ?? 'context', definition.directory || '.', definition.purpose].join(
        '\t',
      ),
    )
  }
} else if (mode === '--describe' && owner && !pairs.length) {
  assert.ok(Object.hasOwn(components, owner), '未登記的構件：' + owner)
  const part = planComponent(
    components[owner].owner ?? 'context',
    'example',
    owner,
    'business-name',
  )
  console.log(
    [
      JSON.stringify(componentDecision(owner), null, 2),
      part.path,
      part.source,
      part.definition.acceptance,
    ].join('\n\n'),
  )
} else if (mode === '--public') {
  assert.ok(owner && pairs.length === 2, usage)
  console.log(generatePublicContract(owner, pairs[0], pairs[1]).join('\n'))
} else if (mode === '--matrix' && !owner) {
  process.stdout.write(componentMatrix())
} else {
  assert.ok(
    (mode === 'context' || mode === 'integration') &&
      owner &&
      pairs.length &&
      (pairs.length % 2 === 0 || (pairs.length === 5 && pairs[2] === '--implements')),
    usage,
  )
  const root = ownerDirectory(mode, owner)
  assert.ok(existsSync(root) && statSync(root).isDirectory(), '請先建立具名所有者：' + root)
  assert.equal(realpathSync(root), resolve(root), '所有者不可使用符號連結：' + root)
  const privateContracts: Array<() => void> = []
  let files: Map<string, string>
  if (pairs[2] === '--implements') {
    assert.equal(pairs.length, 5, usage)
    const { bindComponent } = await import('./components/binding.ts')
    if (mode === 'context') {
      const port = planComponent(mode, owner, pairs[3], pairs[4])
      privateContracts.push(() => assertPrivateContractOwnership(owner, pairs[3], pairs[4], port))
    }
    files = bindComponent(mode, owner, pairs[0], pairs[1], pairs[3], pairs[4])
  } else {
    files = new Map()
    for (let index = 0; index < pairs.length; index += 2) {
      const plan = planComponent(mode, owner, pairs[index], pairs[index + 1])
      if (mode === 'context')
        privateContracts.push(() =>
          assertPrivateContractOwnership(owner, pairs[index], pairs[index + 1], plan),
        )
      const { path, source } = plan
      assert.ok(!files.has(path), '同次生成的構件路徑重疊：' + path)
      files.set(path, source)
    }
  }
  verifyArchitecture(resolve('src/contexts'), files)
  const write = () => writeScaffoldFiles(files, 'identical')
  if (privateContracts.length) {
    withContractOwnership(owner, () => {
      for (const check of privateContracts) check()
      write()
    })
  } else write()
  console.log([...files.keys()].join('\n'))
}
