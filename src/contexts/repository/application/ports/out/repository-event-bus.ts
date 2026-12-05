import type { IssueClosed } from '../../../contracts/index.ts'

export interface RepositoryEventBus<UnitOfWork> {
  publish(unit: UnitOfWork, event: IssueClosed): void
  dispatch(event: IssueClosed): Promise<number>
}
