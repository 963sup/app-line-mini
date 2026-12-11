import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import {
  nativeReleasePaths,
  releaseManifest,
  requiresRichMenuRelease,
} from '../../scripts/line/rich-menu-release-inputs.mjs'

test('Rich Menu 粗粒度 push 路徑與精確發布判定保持一致', () => {
  const yaml = readFileSync(
    new URL('../../.github/workflows/rich-menu.yml', import.meta.url),
    'utf8',
  )
  const paths = [...yaml.matchAll(/^      - '([^']+)'$/gm)].map((match) => match[1])
  assert.deepEqual(paths.sort(), [...nativeReleasePaths, 'package.json'].sort())
  assert.match(yaml, /if: needs\.render\.outputs\.changed == 'true'/)
})

test('測試腳本命名與排序不改變發布輸入；其他套件設定維持保守判定', () => {
  const before = {
    engines: { node: '24.x' },
    dependencies: { x: '1.0.0' },
    scripts: { 'line:rich-menu': 'node release', 'test:e2e': 'old', 'test:workspace': 'serve' },
  }
  const after = {
    ...before,
    scripts: {
      'test:serve': 'serve',
      'test:playwright': 'all',
      'test:e2e': 'journeys',
      'line:rich-menu': 'node release',
    },
  }
  assert.deepEqual(releaseManifest(before), releaseManifest(after))
  assert.notDeepEqual(
    releaseManifest(after),
    releaseManifest({ ...after, dependencies: { x: '2.0.0' } }),
  )
  assert.notDeepEqual(
    releaseManifest(after),
    releaseManifest({
      ...after,
      scripts: { ...after.scripts, 'line:rich-menu': 'node updated-release' },
    }),
  )
  assert.notDeepEqual(
    releaseManifest(after),
    releaseManifest({ ...after, scripts: { ...after.scripts, postinstall: 'node setup' } }),
  )
})

test('Rich Menu 判定使用完整 Git 差異；測試與文件無發布，原生輸入增刪及依賴變更仍發布', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'rich-menu-release-inputs-'))
  t.after(() => rmSync(cwd, { recursive: true, force: true }))
  const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
  git('init', '-q')
  git('config', 'user.name', 'test')
  git('config', 'user.email', 'test@example.invalid')
  git('config', 'commit.gpgsign', 'false')
  const write = (path, value) => {
    const target = join(cwd, path)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, value)
  }
  const commit = () => {
    git('add', '-A')
    git('commit', '-qm', 'fixture')
    return git('rev-parse', 'HEAD')
  }
  const manifest = {
    scripts: { 'line:rich-menu': 'node release', 'test:e2e': 'old' },
    dependencies: { x: '1' },
  }
  write('package.json', JSON.stringify(manifest))
  write('README.md', 'before')
  const base = commit()
  write(
    'package.json',
    JSON.stringify({ ...manifest, scripts: { ...manifest.scripts, 'test:browser': 'new' } }),
  )
  write('README.md', 'after')
  write('tests/browser/new.spec.ts', '// local verification')
  const verification = commit()
  assert.equal(requiresRichMenuRelease(base, verification, cwd), false)
  const path = 'src/infrastructure/integrations/line/messaging/rich-menu/native/menu.json'
  write(path, '{}')
  const native = commit()
  write('README.md', 'later')
  const later = commit()
  assert.equal(requiresRichMenuRelease(verification, later, cwd), true)
  assert.equal(requiresRichMenuRelease(native, later, cwd), false)
  rmSync(join(cwd, path))
  const removed = commit()
  assert.equal(requiresRichMenuRelease(later, removed, cwd), true)
  write('package.json', JSON.stringify({ ...manifest, dependencies: { x: '2' } }))
  const dependency = commit()
  assert.equal(requiresRichMenuRelease(removed, dependency, cwd), true)
  write('pnpm-lock.yaml', 'lockfileVersion: 9')
  const lock = commit()
  assert.equal(requiresRichMenuRelease(dependency, lock, cwd), true)
  assert.throws(() => requiresRichMenuRelease('invalid', lock, cwd), /full before\/after/)
  assert.throws(() => requiresRichMenuRelease('0'.repeat(40), lock, cwd))
})
