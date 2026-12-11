export const emulatorProject = 'demo-app-line-mini'

export function isLoopbackEmulator(address: string | undefined): address is string {
  if (!address) return false
  const port = /^127\.0\.0\.1:([1-9]\d{0,4})$/.exec(address)?.[1]
  return port !== undefined && Number(port) <= 65535
}
