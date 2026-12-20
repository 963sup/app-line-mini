import { expect, test } from 'vitest'
import { traceInvariants } from '../../scripts/verify/verify-invariants.tool.ts'

type Inputs = Parameters<typeof traceInvariants>
function fixture(): Inputs {
  return [
    [['sample.distinct', 'social/follow', 'domain', ['A'], ['follow'], []]],
    {
      A: {
        invariant: 'distinct parties',
        calibrations: 1,
        calibrationFactory: null,
        owns: ['src/contexts/engagement/domain/social-follow.entity.ts#canFollowProfile'],
      },
    },
    ['social/follow', 'social/profile'],
    new Set(['follow']),
  ]
}

test('a reviewed decision links its consumer and owned symbol', () => {
  expect([...(traceInvariants(...fixture()).mapped.get('follow') ?? [])]).toEqual(['A'])
})

const corruptions: Array<[string, (data: Inputs) => void]> = [
  [
    'duplicate ID',
    ([rows]) => {
      rows.push(rows[0])
    },
  ],
  [
    'no authority',
    ([rows]) => {
      rows[0][1] = ''
    },
  ],
  [
    'foreign model',
    ([rows]) => {
      rows[0][1] = 'social/profile'
    },
  ],
  [
    'unknown operation',
    ([rows]) => {
      rows[0][4] = ['other']
    },
  ],
  [
    'orphan law',
    ([rows]) => {
      rows.length = 0
    },
  ],
  [
    'no proof',
    ([rows]) => {
      rows[0][3] = []
    },
  ],
  [
    'authored coverage',
    ([rows]) => {
      Object.assign(rows[0], { coverage: 'direct' })
    },
  ],
  [
    'lost calibration',
    ([, laws]) => {
      laws.A.calibrations = 0
    },
  ],
  [
    'lost owner',
    ([, laws]) => {
      laws.A.owns = []
    },
  ],
  [
    'stale symbol',
    ([, laws]) => {
      laws.A.owns[0] += 'Missing'
    },
  ],
  [
    'stale test',
    ([rows]) => {
      rows[0][5] = ['tests/properties/properties-resource.test.ts#missing']
    },
  ],
]
test.each(corruptions)('rejects %s', (_, change) => {
  const inputs = fixture()
  change(inputs)
  expect(() => traceInvariants(...inputs)).toThrow()
})
