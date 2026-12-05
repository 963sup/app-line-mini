import { getApps, initializeApp } from 'firebase/app'

export function firebaseApp() {
  return (
    getApps().find((app) => app.name === '[DEFAULT]') ??
    initializeApp({
      apiKey: 'AIzaSyDjNM_unoCTk3IONl1AD3CbsEywnFkEJw8',
      appId: '1:372389017431:web:2a7eb13a8a8f666edcb012',
      projectId: 'app-line-mini',
      authDomain: 'app-line-mini.firebaseapp.com',
      storageBucket: 'app-line-mini.firebasestorage.app',
    })
  )
}
