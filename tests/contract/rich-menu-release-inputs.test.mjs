import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import {
  nativeReleasePaths,
  requiresRichMenuRelease,
  richMenuVerificationPaths,
} from '../../scripts/line/rich-menu-release-inputs.mjs'

void test('Rich Menu 驗證路徑覆蓋發布輸入與編輯器；發布須為 work 同一 SHA 且驗證成功', () => {
  const yaml = readFileSync(
    new URL('../../.github/workflows/rich-menu.yml', import.meta.url),
    'utf8',
  )
  const paths = [...yaml.matchAll(/^ {6}- '([^']+)'$/gm)].map((match) => match[1])
  assert.deepEqual(paths.sort(), [...richMenuVerificationPaths].sort())
  for (const path of nativeReleasePaths) assert.ok(paths.includes(path))
  for (const path of [
    'package.json',
    'pnpm-lock.yaml',
    'pnpm-workspace.yaml',
    'messages/**',
    'src/app/features/rich-menu/**',
    'tests/rich-menu-render/**',
  ]) {
    assert.ok(paths.includes(path))
    assert.ok(!nativeReleasePaths.includes(path))
  }
  assert.match(yaml, /workflow_dispatch:\s+inputs:\s+publish:[\s\S]*?default: false/)
  const render = yaml.split('  render:\n')[1].split('  publish:\n')[0]
  assert.match(render, /if: github.ref == 'refs\/heads\/work'/)
  assert.match(render, /if: github.event_name == 'push'/)
  assert.match(render, /run: pnpm verify:rich-menu/)
  assert.doesNotMatch(render, /if: steps\.inputs\.outputs\.changed/)
  const publish = yaml.split('  publish:\n').at(-1)
  assert.match(publish, /github.ref == 'refs\/heads\/work'/)
  assert.match(publish, /needs.render.result == 'success'/)
  assert.match(publish, /github.event_name == 'push' && needs.render.outputs.changed == 'true'/)
  assert.match(publish, /github.event_name == 'workflow_dispatch' && inputs.publish == true/)
  assert.match(publish, /environment: production/)
  for (const job of [render, publish]) assert.match(job, /ref: \$\{\{ github.sha \}\}/)
  assert.doesNotMatch(render, /secrets\.LINE_CHANNEL_ACCESS_TOKEN/)
  const manifest = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'))
  assert.match(
    manifest.scripts['test:rich-menu-publish'],
    /tests\/contract\/rich-menu-release-inputs\.test\.mjs/,
  )
})

void test('Rich Menu 完整 Git 差異：依賴、編輯器與測試變更只驗證，原生輸入增刪才自動發布', (t) => {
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
  assert.equal(requiresRichMenuRelease(removed, dependency, cwd), false)
  write('pnpm-lock.yaml', 'lockfileVersion: 9')
  const lock = commit()
  assert.equal(requiresRichMenuRelease(dependency, lock, cwd), false)
  write('messages/zh-TW.json', '{"six_tile_menu":"六格選單"}')
  write('src/app/features/rich-menu/editor.tsx', '// label fix')
  write('tests/rich-menu-render/render.spec.ts', '// verify')
  const ui = commit()
  assert.equal(requiresRichMenuRelease(lock, ui, cwd), false)
  write(path, '{"native":true}')
  write('pnpm-lock.yaml', 'lockfileVersion: 9\n# dependency update')
  const both = commit()
  assert.equal(requiresRichMenuRelease(lock, both, cwd), true)
  assert.throws(() => requiresRichMenuRelease('invalid', lock, cwd), /full before\/after/)
  assert.throws(() => requiresRichMenuRelease('0'.repeat(40), lock, cwd))
})
