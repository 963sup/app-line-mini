import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import {
  nativeReleasePaths,
  planRichMenuRelease,
  requiresRichMenuRelease,
  richMenuVerificationPaths,
} from '../../scripts/line/rich-menu-release-inputs.mjs'

void test('Rich Menu 驗證路徑覆蓋發布輸入與編輯器；發布須為 work 同一 SHA 且驗證成功', () => {
  const yaml = readFileSync(
    new URL('../../.github/workflows/rich-menu.yml', import.meta.url),
    'utf8',
  )
  assert.match(yaml, /push:\s+branches: \[work\]\s+workflow_dispatch:/)
  const paths = richMenuVerificationPaths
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
  assert.match(render, /actions: read/)
  assert.match(render, /\.name == "publish" and \.conclusion == "success"/)
  assert.match(render, /steps\.inputs\.outputs\.verify == 'true'/)
  assert.match(render, /"\$BEFORE_SHA" "\$GITHUB_SHA" "\$published"/)
  const publish = yaml.split('  publish:\n').at(-1)
  assert.match(publish, /github.ref == 'refs\/heads\/work'/)
  assert.match(publish, /needs.render.result == 'success'/)
  assert.match(publish, /github.event_name == 'push' && needs.render.outputs.changed == 'true'/)
  assert.match(publish, /github.event_name == 'workflow_dispatch' && inputs.publish == true/)
  assert.match(publish, /environment: production/)
  assert.match(publish, /Wait for matching Web deployment/)
  assert.match(publish, /commits\/\$GITHUB_SHA\/status/)
  assert.match(publish, /git\/ref\/heads\/work/)
  assert.match(publish, /statuses: read/)
  assert.ok(
    publish.indexOf('Wait for matching Web deployment') <
      publish.indexOf('Synchronize native menus'),
  )
  assert.match(publish, /\.context == "Vercel"/)
  assert.match(publish, /https:\/\/vercel\.com\/96sup\/app-line-mini\//)
  for (const job of [render, publish]) assert.match(job, /ref: \$\{\{ github.sha \}\}/)
  assert.doesNotMatch(render, /secrets\.LINE_CHANNEL_ACCESS_TOKEN/)
  const manifest = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'))
  assert.match(
    manifest.scripts['test:rich-menu-publish'],
    /tests\/contract\/rich-menu-release-inputs\.test\.mjs/,
  )
})

void test('Rich Menu 完整 Git 差異：依賴、編輯器與測試變更只驗證，原生輸入增刪標記發布候選', (t) => {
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
  // A skipped or failed publish does not consume the native change on a later unrelated push.
  assert.deepEqual(planRichMenuRelease(native, later, verification, cwd), {
    changed: true,
    verify: true,
  })
  assert.deepEqual(planRichMenuRelease(native, later, native, cwd), {
    changed: false,
    verify: false,
  })
  assert.deepEqual(planRichMenuRelease(native, later, '', cwd), { changed: true, verify: true })
  assert.deepEqual(planRichMenuRelease(base, verification, base, cwd), {
    changed: false,
    verify: true,
  })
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
  assert.throws(() => planRichMenuRelease(lock, both, 'invalid', cwd), /full before\/after/)
})

void test('Web 部署閘門只接受目前 work SHA 成功，拒絕過期、失敗及逾時', () => {
  const yaml = readFileSync(
    new URL('../../.github/workflows/rich-menu.yml', import.meta.url),
    'utf8',
  )
  const body = yaml
    .split('      - name: Wait for matching Web deployment\n')[1]
    .split('      - name: Synchronize native menus')[0]
    .split('        run: |\n')[1]
    .split('\n')
    .map((line) => line.slice(10))
    .join('\n')
  const sha = 'a'.repeat(40)
  const fake = `
    gh() {
      case "$2" in
        */git/ref/heads/work) printf '%s\n' "$FIXTURE_HEAD" ;;
        */commits/*/status) printf '%s\n' "$FIXTURE_STATUS" ;;
        *) return 99 ;;
      esac
    }
    sleep() { :; }
  `
  const run = (head, status) => {
    try {
      execFileSync('bash', ['-c', fake + body], {
        env: {
          ...process.env,
          GITHUB_REPOSITORY: 'fixture/repo',
          GITHUB_SHA: sha,
          FIXTURE_HEAD: head,
          FIXTURE_STATUS: status,
        },
        stdio: 'pipe',
      })
      return true
    } catch (error) {
      assert.equal(error.status, 1)
      return false
    }
  }
  assert.equal(run(sha, 'success'), true)
  assert.equal(run('b'.repeat(40), 'success'), false)
  assert.equal(run(sha, 'failure'), false)
  assert.equal(run(sha, 'error'), false)
  assert.equal(run(sha, 'pending'), false)
  assert.equal(run(sha, ''), false)
})

void test('Rich Menu 比對可取回不在分支歷史的發布版本，無法取回時不產生發布決定', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'rich-menu-history-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const runner = join(root, 'runner')
  const remote = join(root, 'remote')
  const git = (cwd, ...args) =>
    execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim()
  function snapshot(dir, label) {
    mkdirSync(dir)
    git(dir, 'init', '-q')
    writeFileSync(join(dir, 'README.md'), label)
    git(dir, 'add', 'README.md')
    git(
      dir,
      '-c',
      'user.name=test',
      '-c',
      'user.email=test@example.invalid',
      '-c',
      'commit.gpgsign=false',
      'commit',
      '-qm',
      label,
    )
    return git(dir, 'rev-parse', 'HEAD')
  }
  const published = snapshot(remote, 'old published history')
  const head = snapshot(runner, 'new history')
  git(runner, 'remote', 'add', 'origin', remote)
  mkdirSync(join(runner, 'scripts/line'), { recursive: true })
  writeFileSync(
    join(runner, 'scripts/line/rich-menu-release-inputs.mjs'),
    readFileSync(new URL('../../scripts/line/rich-menu-release-inputs.mjs', import.meta.url)),
  )
  const body = readFileSync(
    new URL('../../.github/workflows/rich-menu.yml', import.meta.url),
    'utf8',
  )
    .split('      - name: Detect unpublished native release inputs\n')[1]
    .split('      - uses: pnpm/action-setup')[0]
    .split('        run: |\n')[1]
    .split('\n')
    .map((line) => line.slice(10))
    .join('\n')
  const output = join(root, 'output')
  function run(sha) {
    writeFileSync(output, '')
    const history =
      'gh() { case "$2" in */workflows/*) printf "1\\t%s\\n" "$PUBLISHED" ;; */jobs*) echo 1 ;; *) return 99 ;; esac; }\n'
    execFileSync('bash', ['-c', history + body], {
      cwd: runner,
      env: {
        ...process.env,
        GIT_ALLOW_PROTOCOL: 'file',
        GITHUB_REPOSITORY: 'fixture/repo',
        BEFORE_SHA: head,
        GITHUB_SHA: head,
        PUBLISHED: sha,
        GITHUB_OUTPUT: output,
      },
      stdio: 'pipe',
    })
    return readFileSync(output, 'utf8')
  }
  assert.throws(() => git(runner, 'cat-file', '-e', published))
  assert.equal(run(published), 'changed=false\nverify=false\n')
  assert.equal(git(runner, 'rev-parse', 'HEAD'), head)
  assert.throws(() => run('a'.repeat(40)))
  assert.equal(readFileSync(output, 'utf8'), '')
})
