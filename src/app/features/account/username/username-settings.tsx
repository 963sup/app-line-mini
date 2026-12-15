import { lazy, Suspense, useState } from 'react'
import * as m from '@/app/i18n/generated/messages.js'

const Editor = lazy(() => import('./username-editor'))

export function UsernameSettings({
  subject,
  renderUsername,
  organizationId,
}: {
  renderUsername?: (username: string) => import('react').ReactNode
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
