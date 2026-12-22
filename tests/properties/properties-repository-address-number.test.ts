import { readRepositoryAddress } from '../../src/contexts/collaboration/application/repository-read-address.query.ts'
import { expect, it } from 'vitest'
import {
  nextWorkNumber,
  parseWorkReference,
} from '../../src/contexts/collaboration/domain/repository-work-number.vo.ts'
import { repositoryPathName } from '../../src/core/resource/resource-location.core.ts'

it('keeps dotted and mixed-case repository names distinct from account slugs', () => {
  expect(repositoryPathName('A.B_c-1')).toBe('a.b_c-1')
  for (const value of ['.', '..', 'a/b', 'a%2fb', 'a b', 'x'.repeat(101), ''])
    expect(repositoryPathName(value)).toBeUndefined()
})
it('allocates one sequence after every existing number, including legacy gaps', () => {
  for (const [counter, pulls, expected] of [
    [0, [], 1],
    [1, [], 2],
    [2, [1, 7], 8],
    [9, [2], 10],
    [3, [3], 4],
  ] as const) {
    expect(nextWorkNumber(counter, pulls)).toBe(expected)
  }
  for (const value of [-1, NaN, 1.5, Number.MAX_SAFE_INTEGER])
    expect(nextWorkNumber(value, [])).toBeUndefined()
})
it('preserves the namespace of qualified references and rejects malformed references', () => {
  expect(parseWorkReference('#12')).toEqual({ number: 12 })
  expect(parseWorkReference('Acme/App.Web#12')).toEqual({
    owner: 'acme',
    repo: 'app.web',
    number: 12,
  })
  for (const ref of [
    '#0',
    '#01',
    '#-2',
    '#1.2',
    'org/#1',
    '../a#2',
    '#9007199254740992',
    'a/b#3#4',
  ])
    expect(parseWorkReference(ref)).toBeUndefined()
})

it('rejects ambiguous prior numbers and does not probe a foreign target after denial', async () => {
  const named = { owner: 'acme', repo: 'demo' }
  const sources = {
    resolve: ({ repo }: { repo: string }) =>
      Promise.resolve(
        repo === 'demo' ? { username: 'acme', slug: repo, id: 'one', ownerId: 'u' } : undefined,
      ),
    issue: () => Promise.resolve(true),
    pull: () => Promise.resolve(true),
  }
  expect(await readRepositoryAddress({ ...named, ref: '#4' }, sources)).toEqual({
    status: 'conflict',
  })
  const denied = {
    ...sources,
    issue: () => {
      throw Error('unexpected issue probe')
    },
    pull: () => {
      throw Error('unexpected pull probe')
    },
  }
  expect(await readRepositoryAddress({ ...named, ref: 'acme/other#4' }, denied)).toEqual({
    status: 'not-found',
  })
  expect(
    await readRepositoryAddress({ ...named, repo: 'other', ref: 'acme/demo#4' }, denied),
  ).toEqual({ status: 'not-found' })
})
