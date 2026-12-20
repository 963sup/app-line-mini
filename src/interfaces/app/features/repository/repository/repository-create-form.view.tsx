import { useRepository } from '../repository-use-repository.model'
import { refreshFamilies } from '../../../query/query-refresh.model'
import { useQueryClient } from '@tanstack/react-query'
import { Suspense, lazy, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { Dialog, DialogTrigger } from '@/interfaces/shadcn/components/ui/dialog'
import { writeRepository } from './repository-write-repository.model'

const RepositoryCreationDialog = lazy(() => import('./repository-creation-dialog.view'))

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
  const { sources, useCommand } = useRepository()
  const change = useCommand('repository.create', {
    mutationFn: (intent: { name: string; requestId: string }) =>
      writeRepository(ownerId, subject, { action: 'create', ...intent }),
    onSuccess: async (repository) => {
      close()
      await refreshFamilies(client, [sources.list(subject, ownerId)])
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
