import type { LabelTarget } from '../../domain/repository-label.entity.ts'

export type Label = {
  id: string
  name: string
  description: string
  color: string
  version: number
  assigned: boolean
}
export type ReadLabels = (target?: LabelTarget, milestone?: string) => Promise<Array<Label>>
