import type { ViewRevision } from '../../domain/project-tracking-project-view.entity.ts'
import type {
  FieldDefinitionChange,
  ProjectFieldDraft,
  ProjectFieldValue,
} from '../../domain/project-tracking-project-field.entity.ts'

export type FieldAction =
  | {
      action: 'patchValues'
      projectId: string
      ownerId: string
      projectNumber: number
      itemId: string
      changes: Array<{
        fieldId: string
        value: ProjectFieldValue['value']
        expectedVersion: number
      }>
    }
  | { action: 'create'; projectId: string; field: ProjectFieldDraft }
  | ({ projectId: string; fieldId: string } & FieldDefinitionChange)
  | {
      action: 'setValue'
      projectId: string
      itemId: string
      fieldId: string
      value: ProjectFieldValue['value']
      expectedVersion: number
    }

export type FieldWriter = (command: FieldAction) => Promise<boolean>

export type ViewAction = { projectId: string; viewId: string } & ViewRevision
export type ViewWriter = (command: ViewAction) => Promise<boolean>
