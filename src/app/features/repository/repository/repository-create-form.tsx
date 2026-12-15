import { useRepository } from '../use-repository'
import { refreshFamilies } from '../sync'
import { useQueryClient } from '@tanstack/react-query'
import { Suspense, lazy, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { Dialog, DialogTrigger } from '@/shadcn/components/ui/dialog'
import { repositoryKeys } from '../query-keys'
import { writeRepository } from './repository-queries'

const RepositoryCreationDialog = lazy(() => import('./repository-creation-dialog'))

export function RepositoryCreateForm({
  ownerId,
  ownerName,
  subject,
  trigger,
  label,
  initialOpen = false,
  onDismiss,
  onCreated,
}: {
  ownerId: string
  ownerName?: string
  subject: string
  trigger: ReactElement
  label: ReactNode
  initialOpen?: boolean
  onDismiss?: () => void
  onCreated?: (id: string) => Promise<void>
}) {
  const client = useQueryClient()
  const [creating, setCreating] = useState(initialOpen)
  function close() {
    setCreating(false)
    onDismiss?.()
  }
  const change = useRepository().useCommand('repository.create', {
    mutationFn: (intent: { name: string; requestId: string }) =>
      writeRepository(ownerId, subject, { action: 'create', ...intent }),
    onSuccess: async (repository) => {
      close()
      await refreshFamilies(client, [repositoryKeys.list(subject, ownerId)])
      if (repository) {
        await onCreated?.(repository.id)
      }
    },
  })
  const busy = change.isPending

  return (
    <Dialog
      open={creating}
      onOpenChange={(next) => {
        if (busy) return
        if (next) {
          change.reset()
          setCreating(true)
        } else close()
      }}
    >
      <DialogTrigger render={trigger}>{label}</DialogTrigger>
      {creating && (
        <Suspense fallback={null}>
          <RepositoryCreationDialog
            ownerName={ownerName}
            busy={busy}
            error={change.error}
            close={close}
            submit={(name) =>
              change.mutate(
                change.variables?.name === name
                  ? change.variables
                  : { name, requestId: crypto.randomUUID() },
              )
            }
          />
        </Suspense>
      )}
    </Dialog>
  )
}
