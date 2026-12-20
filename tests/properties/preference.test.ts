import { expect, test, vi } from 'vitest'
import { setInterfaceLocale } from '../../src/contexts/platform/contracts/preference-application.api.ts'
import { interfaceLocales } from '../../src/contexts/platform/contracts/preference-public.api.ts'

test('private language selection', async () => {
  const write = vi.fn(() => Promise.resolve({ status: 'ok' } as const))
  const command = { action: 'set-interface-locale', locale: 'en', expectedSubject: 'a' } as const
  expect(interfaceLocales).toEqual(['zh-TW', 'en'])
  expect(await setInterfaceLocale('b', command, write)).toEqual({ status: 'forbidden' })
  expect(write).not.toHaveBeenCalled()
  for (const locale of ['en', 'zh-TW', 'en'] as const) {
    expect(await setInterfaceLocale('a', { ...command, locale }, write)).toEqual({ status: 'ok' })
    expect(write).toHaveBeenLastCalledWith('a', locale)
  }
  expect(
    await setInterfaceLocale('a', command, () => Promise.resolve({ status: 'not-found' } as const)),
  ).toEqual({
    status: 'not-found',
  })
  write.mockRejectedValueOnce(new Error('commit failed'))
  await expect(setInterfaceLocale('a', command, write)).rejects.toThrow('commit failed')
})
