import { getApps, initializeApp } from 'firebase/app'
import { emulatorProject } from '../../../../environments/environment-emulator.config'

declare const __FIREBASE_EMULATOR_PORTS__: [number, number]

export const emulatorHost = '127.0.0.1'
export const [authEmulatorPort, firestoreEmulatorPort] = __FIREBASE_EMULATOR_PORTS__

export function emulatorApp() {
  return (
    getApps().find((app) => app.name === emulatorProject) ??
    initializeApp(
      {
        projectId: emulatorProject,
        apiKey: 'demo-local-key',
        appId: '1:123:web:local',
        storageBucket: emulatorProject + '.appspot.com',
      },
      emulatorProject,
    )
  )
}
