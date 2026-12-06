import type { RepositoryEvent } from '../../../contracts/index.ts'

export interface RepositoryEventBus<UnitOfWork> {
  publish(unit: UnitOfWork, event: RepositoryEvent): void
  dispatch(event: RepositoryEvent): Promise<number>
}
