import type { LabelTarget } from '../../../../domain/label/label.ts'

export type Label = {
  id: string
  name: string
  description: string
  color: string
  version: number
  assigned: boolean
}
export type ReadLabels = (target?: LabelTarget) => Promise<Array<Label>>
