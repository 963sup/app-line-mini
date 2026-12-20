import { clientEnv } from '../../../../environments/environment-client.browser.ts'
import { initializeApp } from 'firebase/app'
import type { FirebaseApp } from 'firebase/app'
import { ReCaptchaEnterpriseProvider, initializeAppCheck } from 'firebase/app-check'

let configuredApp: FirebaseApp | undefined

export function firebaseApp() {
  if (configuredApp) return configuredApp

  const development = clientEnv('DEV') && clientEnv('MODE') === 'line-development'
  const projectId = clientEnv('VITE_FIREBASE_PROJECT_ID')
  const app = initializeApp(
    development
      ? {
          apiKey: clientEnv('VITE_FIREBASE_API_KEY'),
          appId: clientEnv('VITE_FIREBASE_APP_ID'),
          projectId,
          authDomain: projectId + '.firebaseapp.com',
          storageBucket: clientEnv('VITE_FIREBASE_STORAGE_BUCKET'),
        }
      : {
          apiKey: 'AIzaSyDjNM_unoCTk3IONl1AD3CbsEywnFkEJw8',
          appId: '1:372389017431:web:2a7eb13a8a8f666edcb012',
          projectId: 'app-line-mini',
          authDomain: 'app-line-mini.firebaseapp.com',
          storageBucket: 'app-line-mini.firebasestorage.app',
        },
  )
  const siteKey = development
    ? clientEnv('VITE_FIREBASE_APP_CHECK_SITE_KEY')
    : typeof window !== 'undefined' && window.location.hostname === 'app-line-mini.vercel.app'
      ? '6Leimj8uAAAAAOfkD-Wf-sGzT1xod1MQA1vfIMXv'
      : undefined
  if (typeof window !== 'undefined' && siteKey) {
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(siteKey),
      isTokenAutoRefreshEnabled: true,
    })
  }
  configuredApp = app
  return app
}
