import assert from 'node:assert/strict'
import test from 'node:test'
import { conversationItem } from '../../../domain/conversation/conversation-item.ts'

void test('群組工具只接受具明確指令、有效日期與正金額的來源', () => {
  assert.deepEqual(conversationItem('公告：入口改到二樓'), {
    kind: 'announcement',
    title: '入口改到二樓',
  })
  assert.deepEqual(conversationItem('提醒: 2028-02-29 回電'), {
    kind: 'reminder',
    title: '回電',
    date: '2028-02-29',
  })
  assert.deepEqual(conversationItem('報帳：TWD 180.50 午餐'), {
    kind: 'expense',
    currency: 'TWD',
    amount: '180.50',
    title: '午餐',
  })
  for (const invalid of [
    '一般對話',
    '待辦： ',
    '行程：2027-02-29 開會',
    '報帳：USD 0 退款',
    '報帳：JPY 1.50 車資',
  ])
    assert.equal(conversationItem(invalid), undefined)
})
