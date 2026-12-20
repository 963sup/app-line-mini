import type {
  FieldDefinitionChange,
  ProjectFieldDraft,
  ProjectFieldValue,
} from '../domain/project-tracking-project-field.model.ts'

export type FieldAction =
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
