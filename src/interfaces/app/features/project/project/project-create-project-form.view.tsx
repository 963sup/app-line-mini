import { refreshFamilies } from '../../../query/query-refresh.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Suspense, lazy, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { submitCreateProject } from '../../../../../contexts/collaboration/adapters/inbound/functions/project/project/create-project.functions'
import { projectKeys } from '../project-query-keys.model'
import { Button } from '../../../../shadcn/components/ui/button'
import { Dialog, DialogTrigger } from '../../../../shadcn/components/ui/dialog'
import { SidebarGroupAction } from '../../../../shadcn/components/ui/sidebar'

const ProjectCreationDialog = lazy(() => import('./project-creation-dialog.view'))

async function createProject(
  ownerId: string,
  subject: string,
  fields: { title: string; requestId: string },
) {
  const organizationId = ownerId === subject ? undefined : ownerId
  return submitCreateProject({
    data:
      organizationId === undefined
        ? { ...fields, subject }
        : { ...fields, subject, organizationId },
  })
}

export function CreateProjectForm({
  ownerId,
  subject,
  label,
  sidebarOwner,
  empty = false,
  onCreated,
  initialOpen = false,
  onDismiss,
}: {
  ownerId: string
  subject: string
  label: string
  sidebarOwner?: string
  empty?: boolean
  initialOpen?: boolean
  onDismiss?: () => void
  onCreated?: (number: number) => Promise<void>
}) {
  const client = useQueryClient()
  const [open, setOpen] = useState(initialOpen)
  const creation = useMutation({
    mutationFn: (fields: { title: string; requestId: string }) =>
      createProject(ownerId, subject, fields),
    onSuccess: async (result) => {
      if (result.status !== 'ok') return
      setOpen(false)
      onDismiss?.()
      await refreshFamilies(client, [projectKeys.list(subject, ownerId)])
      await onCreated?.(result.project.number)
    },
  })
  const unconfirmed = creation.isError
  const rejected = creation.data?.status !== 'ok' ? creation.data?.status : undefined
  const saving = creation.isPending

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && saving) return
        if (next && !unconfirmed) creation.reset()
        setOpen(next)
        if (!next) onDismiss?.()
      }}
    >
      {sidebarOwner === undefined ? (
        <DialogTrigger render={<Button />}>{label}</DialogTrigger>
      ) : empty ? (
        <DialogTrigger
          render={
            <Button size="sm" variant="ghost" className="w-fit justify-start" aria-label={label} />
          }
        >
          <Plus />
          {m.create_first_project()}
        </DialogTrigger>
      ) : (
        <DialogTrigger
          render={<SidebarGroupAction aria-label={label} title={label} className="top-2.5" />}
        >
          <Plus />
        </DialogTrigger>
      )}
      {open && (
        <Suspense fallback={null}>
          <ProjectCreationDialog
            sidebarOwner={sidebarOwner}
            saving={saving}
            retryTitle={unconfirmed ? creation.variables.title : undefined}
            error={creation.error}
            rejected={rejected}
            close={() => {
              setOpen(false)
              onDismiss?.()
            }}
            submit={(title) =>
              creation.mutate(
                unconfirmed ? creation.variables : { title, requestId: crypto.randomUUID() },
              )
            }
          />
        </Suspense>
      )}
    </Dialog>
  )
}
