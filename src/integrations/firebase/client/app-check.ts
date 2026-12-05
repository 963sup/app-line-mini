import { getToken, initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check'
import { firebaseApp } from './app'

const appCheck = initializeAppCheck(firebaseApp(), {
  provider: new ReCaptchaEnterpriseProvider('6Leimj8uAAAAAOfkD-Wf-sGzT1xod1MQA1vfIMXv'),
  isTokenAutoRefreshEnabled: true,
})

export async function verifyAppCheck() {
  await getToken(appCheck)
}
