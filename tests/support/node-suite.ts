export async function globalSetup() {
  await import('../../mocks/firebase/require-emulators.ts')
}
