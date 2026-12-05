import { getApps, initializeApp } from 'firebase/app'
import config from '../firebase.local.json' with { type: 'json' }

export const emulatorProject = 'demo-line-mini-app'
export const emulatorHost = '127.0.0.1'
export const emulatorPorts = config.emulators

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
