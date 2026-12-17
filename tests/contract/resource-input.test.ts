import assert from 'node:assert/strict'
import test from 'node:test'
import { safeParse } from 'valibot'
import { asciiResourceIdSchema, resourceSegmentSchema } from '../../src/core/resource/input.ts'

void test('資源識別兩種格式共用長度與路徑限制，保留不同字元集', () => {
  for (const schema of [resourceSegmentSchema, asciiResourceIdSchema]) {
    for (const value of ['', '.', '..', 'a/b', 'a'.repeat(129), 123, null])
      assert.equal(safeParse(schema, value).success, false)
    for (const value of ['a', 'a'.repeat(128), 'org:A_1.-', '...'])
      assert.equal(safeParse(schema, value).output, value)
  }
  for (const value of ['現場一', ' A ', 'a+b', '工地#2']) {
    assert.equal(safeParse(resourceSegmentSchema, value).output, value)
    assert.equal(safeParse(asciiResourceIdSchema, value).success, false)
  }
})
