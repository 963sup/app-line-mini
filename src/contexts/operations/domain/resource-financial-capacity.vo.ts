export type Capacity = Readonly<{ capacity: number; allocated: number; consumed: number }>

/** Direct consumption only. Child spending remains covered by outstanding allocations. */
export function availableBudget({ capacity, allocated, consumed }: Capacity) {
  return capacity - allocated - consumed
}

export function isValidCapacity(input: Capacity) {
  return (
    [input.capacity, input.allocated, input.consumed].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) && availableBudget(input) >= 0
  )
}

type Allocation = Capacity & {
  enterpriseId: string
  organizationId?: string
  repositoryId?: string
  ownerGeneration: number
  affiliationVersion: number
  version: number
}

/** Project only after Finance checks authority, allocation identity and validity. */
export function capacitySummary(input: Allocation) {
  const {
    enterpriseId,
    organizationId,
    repositoryId,
    ownerGeneration,
    affiliationVersion,
    version,
    capacity,
    allocated,
    consumed,
  } = input
  return {
    budget: {
      enterpriseId,
      ...(organizationId !== undefined && { organizationId }),
      ...(repositoryId !== undefined && { repositoryId }),
      ownerGeneration,
      affiliationVersion,
      version,
      capacity,
      allocated,
      consumed,
    },
    available: availableBudget(input),
  }
}
