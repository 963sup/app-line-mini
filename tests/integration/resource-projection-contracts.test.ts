import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as v from 'valibot'
import { contract as stars } from '../../src/contexts/repository/contracts/operations/star/read-stars.contract.ts'
import { contract as lists } from '../../src/contexts/repository/contracts/operations/star/update-star-list.contract.ts'
import { contract as file } from '../../src/contexts/resource/contracts/operations/file/write-file.contract.ts'
import { contract as files } from '../../src/contexts/resource/contracts/operations/file/read-files.contract.ts'
import { contract as repository } from '../../src/contexts/repository/contracts/operations/repository/list-repositories.contract.ts'

void test('resource projections and multipart operations keep distinct validated intents', () => {
  assert.equal(
    v.safeParse(stars.actions.list.input, { subject: 'u', repositoryId: 'r' }).success,
    false,
  )
  assert.equal(
    v.safeParse(stars.actions.summary.input, { subject: 'u', repositoryId: 'r' }).success,
    true,
  )
  assert.equal(
    v.safeParse(lists.actions.setMembership.input, {
      subject: 'u',
      name: 'list',
      repositoryId: 'r',
    }).success,
    false,
  )
  assert.equal(
    v.safeParse(files.actions.history.input, { subject: 'u', repositoryId: 'r' }).success,
    false,
  )
  const upload = new FormData()
  upload.set('action', 'create')
  upload.set('file', new File(['evidence'], 'evidence.txt'))
  upload.set('repositoryId', 'repo')
  upload.set('requestId', 'request')
  upload.set('title', 'Evidence')
  assert.equal(v.safeParse(file.actions.create.input, upload).success, true)
  assert.equal(v.safeParse(file.actions.revise.input, upload).success, false)
  assert.equal(
    v.safeParse(repository.output, {
      status: 'ok',
      canCreate: true,
      repositories: [{ id: 'r', name: 'Repository' }],
    }).success,
    true,
  )
})
