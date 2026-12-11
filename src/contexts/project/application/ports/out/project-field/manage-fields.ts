import type {
  ProjectField,
  ProjectFieldValue,
} from '../../../../domain/project-field/project-field.ts'

export type FieldAction =
  | { action: 'create'; projectId: string; field: ProjectField }
  | {
      action: 'setValue'
      projectId: string
      itemId: string
      fieldId: string
      value: ProjectFieldValue['value']
      expectedVersion: number
    }

export type FieldWriter = (command: FieldAction) => Promise<boolean>
