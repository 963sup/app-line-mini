import type { Liff } from '@line/liff'

let initialization: Promise<Liff> | undefined

export function initializeLiff(start: (sdk: Liff) => Promise<void>) {
  initialization ??= import('@line/liff').then(async ({ default: sdk }) => {
    await start(sdk)
    return sdk
  }).catch(error => {
    initialization = undefined
    throw error
  })
  return initialization
}
