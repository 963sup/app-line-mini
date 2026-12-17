import { validExtractionSources } from '../../domain/information/extraction-sources.ts'
import {
  fileRevisionVersion,
  nextFileTitle,
  prepareFileWrite,
  replayedFilePath,
} from '../../domain/information/file.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { canUseReference, pinReference } from '../../domain/information/reference.ts'

void test('固定版次只保留識別與用途，來源更新不改寫引用', () => {
  const v = {
    source: 'Content' as const,
    scope: { kind: 'Repository' as const, id: 'repo' },
    assetId: 'manual',
    revision: '1',
    body: 'secret',
  }
  const ref = pinReference(v, 'repair', 'instructions', true)
  assert.ok(ref)
  assert.equal(ref.purpose, 'instructions')
  assert.equal(ref.workId, 'repair')
  assert.ok(!('body' in ref))
  v.revision = '2'
  assert.equal(ref.revision, '1')
  assert.equal(canUseReference(ref, v), false)
  v.scope.id = 'other'
  assert.equal(ref.scope.id, 'repo')
})
void test('每次核對來源資格與指定版本，拒絕缺失或錯置的來源', () => {
  const v = {
    source: 'Repository' as const,
    scope: { kind: 'Repository' as const, id: 'repo' },
    assetId: 'manual',
    revision: '1',
  }
  assert.equal(pinReference(v, 'repair', 'instructions', false), undefined)
  assert.equal(pinReference({ ...v, revision: '' }, 'repair', 'instructions', true), undefined)
  const ref = pinReference(v, 'repair', 'instructions', true)
  assert.ok(ref)
  assert.equal(canUseReference(ref, v), true)
  assert.equal(canUseReference(ref, undefined), false)
  assert.equal(canUseReference(ref, { ...v, source: 'Content' }), false)
  assert.equal(canUseReference(ref, { ...v, assetId: 'other' }), false)
})

void test('文件寫入規則固定同一來源版次、重送內容與標題', () => {
  const file = { path: 'new', name: 'receipt.pdf', size: 1, sha256: 'hash' }
  const create = { action: 'create', title: '  receipt  ', requestId: 'r', file } as const
  const prepared = prepareFileWrite(create)
  assert.deepEqual(prepared, { ...create, title: 'receipt' })
  assert.equal(prepareFileWrite({ ...create, title: ' ' }), undefined)
  assert.equal(prepareFileWrite({ ...create, file: { ...file, size: 4194305 } }), undefined)
  assert.equal(fileRevisionVersion(create), 1)
  const previous = { version: 1, title: create.title, file: { ...file, path: 'old' } }
  assert.equal(replayedFilePath(previous, create, 1), 'old')
  assert.equal(replayedFilePath(previous, { ...create, title: 'changed' }, 1), undefined)
  assert.equal(replayedFilePath(previous, create, 2), undefined)
  const revise = {
    action: 'revise',
    fileId: 'f',
    expectedVersion: 1,
    requestId: 'r2',
    file,
  } as const
  assert.equal(fileRevisionVersion(revise), 2)
  assert.equal(
    fileRevisionVersion({ ...revise, expectedVersion: Number.MAX_SAFE_INTEGER }),
    undefined,
  )
  assert.equal(
    nextFileTitle(revise, 'repo', { repositoryId: 'repo', version: 1, title: 'original' }),
    'original',
  )
  assert.equal(
    nextFileTitle(revise, 'repo', { repositoryId: 'other', version: 1, title: 'original' }),
    undefined,
  )
  assert.equal(
    nextFileTitle(revise, 'repo', { repositoryId: 'repo', version: 2, title: 'original' }),
    undefined,
  )
})

void test('固定檔案引用以兩個識別欄位去重，不因分隔符號碰撞', () => {
  const first = { fileId: 'a:b', revisionId: 'c' }
  const second = { fileId: 'a', revisionId: 'b:c' }
  assert.equal(validExtractionSources([first, second]), true)
  assert.equal(validExtractionSources([first, { ...first }]), false)
})
