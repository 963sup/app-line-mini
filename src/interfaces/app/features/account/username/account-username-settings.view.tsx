import type { ReactNode } from 'react'
import { Suspense, lazy, useState } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'

const Editor = lazy(() => import('./account-username-editor.view'))

export function UsernameSettings({
  subject,
  renderUsername,
  organizationId,
}: {
  renderUsername?: (username: string) => ReactNode
  subject: string
  organizationId?: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer font-medium">{m.username_settings()}</summary>
      {open && (
        <Suspense fallback={<p role="status">{m.loading()}</p>}>
          <Editor
            renderUsername={renderUsername}
            key={JSON.stringify([subject, organizationId])}
            subject={subject}
            organizationId={organizationId}
          />
        </Suspense>
      )}
    </details>
  )
}
