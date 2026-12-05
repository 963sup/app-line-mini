import assert from 'node:assert/strict'
import { withContractOwnership } from './components/public-contract.ts'
import { checkFeaturePlan } from './check-feature-plan.ts'
import { assertSafeTarget, writeScaffoldFiles } from './scaffold-files.ts'
import { planContext } from './initialize-context.ts'
import { existsSync, readFileSync } from 'node:fs'
import { posix, resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import {
  decisionSummary,
  key,
  operationDir,
  parseDecision,
  paths,
  plannedComponents,
  readCatalog,
} from './feature-plan.ts'
import { renderFeature } from './render-feature.ts'

const preview = process.argv[2] === '--plan'
const args = process.argv.slice(preview ? 3 : 2)
const [context, operation, kind] = args
const fromFile = args.length === 1 && context?.endsWith('.json')
if (!fromFile && args.length !== 3)
  throw new Error('用法：feature:new <decision.json> 或 <context> <operation> <query|command>')
const d = parseDecision(
  fromFile
    ? JSON.parse(readFileSync(context, 'utf8'))
    : {
        context,
        operation,
        kind,
        title: operation,
        actor: 'anonymous',
        audience: 'public',
        resource: '待填',
        permission: '待填',
        fallback: '待填',
        domain: false,
        dependency: 'none',
        ...(kind === 'command'
          ? { idempotency: { strategy: 'intent-key', fields: ['intentId'], meaning: '待填' } }
          : {}),
        api: [],
        ui: false,
        richMenu: false,
        tests: true,
      },
)
const json = operationDir + '/' + key(d) + '.json'

const p = paths(d)
const contents = renderFeature(d)

if (!fromFile || resolve(context) !== resolve(json))
  contents.set(json, JSON.stringify(d, null, 2) + '\n')
const template = readFileSync(
  new URL('./templates/documents/feature-contract.md', import.meta.url),
  'utf8',
)
const documentDir = 'scripts/generate/templates/documents'
// The source template and the emitted feature document have different link bases.
const rebased = template.replace(/\]\(([^)\s]+)\)/g, (match, link: string) =>
  /^(?:[a-z]+:|#)/i.test(link)
    ? match
    : '](' + posix.relative(operationDir, posix.join(documentDir, link)) + ')',
)
const doc = rebased
  .replace('〈操作名稱〉', d.title)
  .replace(
    '- 用例：待實作',
    p.useCase ? '- 用例：[用例](../../' + p.useCase + ')' : '- 用例：純展示',
  )
  .replace(
    '- 自動測試：待實作',
    p.test ? '- 自動測試：[測試](../../' + p.test + ')' : '- 自動測試：未選用',
  )
const markdown = operationDir + '/' + key(d) + '.md'
contents.set(markdown, doc + '\n' + decisionSummary(d) + '\n')
for (const path of new Set([json, ...contents.keys()])) assertSafeTarget(path)
readCatalog(operationDir, d)
function generate() {
  const files = new Map<string, Buffer | string>(planContext(d.context))
  const conflict = (path: string) =>
    key(d) + ' 生成衝突：' + path + '；請核對所有權與內容，已登記的操作使用 feature:sync'
  const overlappingFile = [...contents.keys()].find((path) => existsSync(path))
  if (overlappingFile) {
    assert.ok(existsSync(json) && existsSync(markdown), conflict(overlappingFile))
    assert.ok(isDeepStrictEqual(JSON.parse(readFileSync(json, 'utf8')), d), conflict(json))
    assert.equal(files.size, 0, conflict([...files.keys()][0] ?? markdown))
    for (const [path, source] of contents) {
      if (path === json) continue
      assert.ok(existsSync(path) && readFileSync(path).equals(Buffer.from(source)), conflict(path))
    }
    checkFeaturePlan(d, contents, contents)
    return []
  }
  checkFeaturePlan(d, contents, contents)
  for (const [path, content] of contents) files.set(path, content)
  if (preview) return [...files.keys()]
  const write = () => writeScaffoldFiles(files, 'identical')
  if (d.components?.length) {
    withContractOwnership(d.context, () => {
      plannedComponents(d)
      write()
    })
  } else write()
}
const create = generate()
if (preview)
  console.log(
    JSON.stringify(
      {
        operation: key(d),
        create,
        reuse: [
          ...Object.values(d.reuse ?? {}),
          ...plannedComponents(d)
            .filter((x) => x.reuse)
            .map((x) => x.path),
        ],
        bindings: plannedComponents(d)
          .filter((x) => x.portPath)
          .map((x) => ({ adapter: x.path, port: x.portPath })),
      },
      null,
      2,
    ),
  )
else console.log([...contents.keys()].join('\n'))
