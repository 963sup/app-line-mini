import { useAtom, useCreateAtom } from '@tanstack/react-store'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { miniAppUrl } from '../../../../../infrastructure/integrations/line/mini-app/line-url.protocol'
import {
  lineShareUrl,
  shareText,
} from '../../../../../infrastructure/integrations/line/mini-app/line-sharing.protocol'
import { readyMiniAppSdk } from '../../../../../infrastructure/integrations/line/mini-app/line-initialize.protocol'

/** Share only the public route pathname. Do not copy the active URL or retry an uncertain send. */
export function ShareAddress({ pathname }: { pathname: string }) {
  const text = miniAppUrl() + pathname
  // 同步讀取同一份狀態，避免 React 重繪前重複開啟分享視窗。
  const share = useCreateAtom<'pending' | Awaited<ReturnType<typeof shareText>> | undefined>(
    undefined,
  )
  const [status, setStatus] = useAtom(share)
  return (
    <>
      <a
        href={lineShareUrl(text)}
        aria-disabled={status === 'pending'}
        onClick={async (e) => {
          if (share.get() === 'pending') {
            e.preventDefault()
            return
          }
          const sdk = readyMiniAppSdk()
          if (!sdk?.isLoggedIn() || !sdk.isApiAvailable('shareTargetPicker')) return
          e.preventDefault()
          setStatus('pending')
          try {
            setStatus(await shareText(sdk, text))
          } catch {
            setStatus('unconfirmed')
          }
        }}
      >
        {m.address_share()}
      </a>
      {status && (
        <span role="status">
          {status === 'pending'
            ? m.loading()
            : status === 'sent'
              ? m.address_sent()
              : m.address_unconfirmed()}
        </span>
      )}
    </>
  )
}
