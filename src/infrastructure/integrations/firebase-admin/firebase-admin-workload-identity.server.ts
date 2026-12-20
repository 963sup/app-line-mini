import { getVercelOidcToken } from '@vercel/oidc'
import { GoogleAuth, IdentityPoolClient } from 'google-auth-library'

export function workloadIdentity({
  projectId,
  provider,
  serviceAccountId,
}: {
  projectId: string
  provider: string
  serviceAccountId: string
}) {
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
      const remaining = Math.floor(((expiry ?? 0) - Date.now()) / 1000)
      if (!token || !Number.isFinite(remaining) || remaining <= 0)
        throw new Error('Google 聯合身分未取得有效存取權杖')
      return { access_token: token, expires_in: remaining }
    },
  }
  return { serviceAccountId, credential, auth: new GoogleAuth({ projectId, authClient }) }
}
