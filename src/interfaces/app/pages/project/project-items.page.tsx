import type { ComponentProps, ReactNode } from 'react'
import { SourceReminderDisclosure } from '../../features/account/reminder/account-reminder.entry'
import { Suspense } from 'react'
import { useProjectPageContext } from '../../layouts/project/project-context.model'
import {
  ConvertDraftIssue,
  CreateDraftIssue,
  ItemArchiveButton,
  ProjectItems,
} from '../../features/project/project-public.entry'

export function ProjectItemsPage({
  params,
  search,
  onCreated,
  onFilter,
  renderItem,
  renderSource,
  closeDetail,
  archiveLink,
}: {
  params: { ownerId: string; projectNumber: string }
  search: { item?: string; filter?: string; archived?: boolean }
  onCreated: (id: string) => void
  onFilter: (filter: string) => void
} & {
  renderItem: ComponentProps<typeof ProjectItems>['renderItem']
  renderSource: ComponentProps<typeof ProjectItems>['renderSource']
  closeDetail: ComponentProps<typeof ProjectItems>['closeDetail']
  archiveLink: ReactNode
}) {
  const { project, manage, subject } = useProjectPageContext()
  return (
    <ProjectItems
      toolbar={archiveLink}
      fieldScope={manage ? { subject, ownerId: params.ownerId, projectId: project.id } : undefined}
      addItem={
        manage && !search.archived ? (
          <CreateDraftIssue
            key={project.id}
            subject={subject}
            ownerId={params.ownerId}
            projectId={project.id}
            onCreated={onCreated}
          />
        ) : undefined
      }
      archived={search.archived === true}
      renderArchive={
        manage
          ? (id, archived) => (
              <ItemArchiveButton
                key={'archive:' + id}
                projectId={project.id}
                ownerId={params.ownerId}
                subject={subject}
                itemId={id}
                archived={archived}
              />
            )
          : undefined
      }
      project={project}
      itemId={search.item}
      filter={search.filter ?? ''}
      onFilter={onFilter}
      renderItem={renderItem}
      renderDraftAction={
        manage
          ? (id) => (
              <ConvertDraftIssue
                key={'convert:' + id}
                subject={subject}
                ownerId={params.ownerId}
                projectId={project.id}
                itemId={id}
              />
            )
          : undefined
      }
      renderDeadlines={(item) =>
        project.fields
          ?.filter(
            (field) =>
              field.kind === 'date' &&
              typeof item.fieldValues?.find((value) => value.fieldId === field.id)?.value ===
                'string',
          )
          .map((field) => (
            <section key={field.id} className="grid gap-1">
              <p>
                {field.name} ·{' '}
                {item.fieldValues?.find((value) => value.fieldId === field.id)?.value}
              </p>
              <Suspense fallback={null}>
                <SourceReminderDisclosure
                  subject={subject}
                  target={{
                    kind: 'project-date',
                    projectId: project.id,
                    itemId: item.id,
                    fieldId: field.id,
                  }}
                />
              </Suspense>
            </section>
          ))
      }
      renderSource={renderSource}
      closeDetail={closeDetail}
    />
  )
}
