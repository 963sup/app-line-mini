import { useState, type ReactElement } from 'react'
import type { MiniAppAccount } from '../../iam/contracts/index'
import { SidebarFooter } from '../../../shadcn/components/ui/sidebar'

export function SidebarAccount({
  account,
  renderProfileLink,
}: {
  account: MiniAppAccount
  renderProfileLink: (content: ReactElement) => ReactElement
}) {
  const [failedPhoto, setFailedPhoto] = useState<string>()

  return (
    <SidebarFooter className="border-t border-sidebar-border">
      {renderProfileLink(
        <>
          <span
            aria-hidden="true"
            className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-lg bg-sidebar-accent"
          >
            {account.pictureUrl && failedPhoto !== account.pictureUrl ? (
              <img
                className="size-full object-cover"
                src={account.pictureUrl}
                alt=""
                onError={() => setFailedPhoto(account.pictureUrl)}
              />
            ) : (
              Array.from(account.displayName)[0]
            )}
          </span>
          <span className="truncate text-sm font-medium">{account.displayName}</span>
        </>,
      )}
    </SidebarFooter>
  )
}
