import { serverEnv } from '../../../../environments/server.server.ts'
import { getVercelOidcToken } from '@vercel/oidc'
import { GoogleAuth, IdentityPoolClient } from 'google-auth-library'

export function workloadIdentity(projectId: string) {
  const provider = serverEnv('GCP_WORKLOAD_IDENTITY_PROVIDER')
  const serviceAccountId = serverEnv('GCP_SERVICE_ACCOUNT_EMAIL')
  if (!provider || !serviceAccountId) throw new Error('Vercel 缺少 Google 服務帳戶聯合身分設定')
  const authClient = new IdentityPoolClient({
    audience: '//iam.googleapis.com/' + provider,
    subject_token_type: 'urn:ietf:params:oauth:token-type:jwt',
    token_url: 'https://sts.googleapis.com/v1/token',
    service_account_impersonation_url:
      'https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/' +
      serviceAccountId +
      ':generateAccessToken',
    subject_token_supplier: { getSubjectToken: () => getVercelOidcToken() },
  })
  const credential = {
    async getAccessToken() {
      const { token } = await authClient.getAccessToken()
      const expiry = authClient.credentials.expiry_date
      if (!token || !expiry) throw new Error('Google 聯合身分未取得有效存取權杖')
      return { access_token: token, expires_in: Math.floor((expiry - Date.now()) / 1000) }
    },
  }
  return { serviceAccountId, credential, auth: new GoogleAuth({ projectId, authClient }) }
}
