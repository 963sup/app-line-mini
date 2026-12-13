import { useMutation, useQueryClient } from '@tanstack/react-query'
import { lazy, Suspense, useState, type ReactElement, type ReactNode } from 'react'
import { Dialog, DialogTrigger } from '@/shadcn/components/ui/dialog'
import { repositoryListOptions, writeRepository } from './repository-queries'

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
  const options = repositoryListOptions(subject, ownerId)
  const [creating, setCreating] = useState(initialOpen)
  const change = useMutation({
    mutationFn: (intent: { name: string; requestId: string }) =>
      writeRepository(ownerId, subject, { action: 'create', ...intent }),
    onSuccess: async (repository) => {
      setCreating(false)
      onDismiss?.()
      if (ownerId !== subject) await client.invalidateQueries({ queryKey: options.queryKey })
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
        if (next) change.reset()
        else {
          onDismiss?.()
        }
        setCreating(next)
      }}
    >
      <DialogTrigger render={trigger}>{label}</DialogTrigger>
      {creating && (
        <Suspense fallback={null}>
          <RepositoryCreationDialog
            ownerName={ownerName}
            busy={busy}
            error={change.error}
            close={() => {
              setCreating(false)
              onDismiss?.()
            }}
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
