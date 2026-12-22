type Endpoint = { ownerId: string; repositoryId: string; ownerGeneration: number }

export type Movement = Readonly<{
  id: string
  origin: Endpoint
  destination: Endpoint
  from: number
}>

/** The actor's global journey and local record must describe the same trip. */
export function matchesMovement(
  journey: Omit<Movement, 'destination'> & { destination?: Endpoint },
  row: { id: string; from: number; destination?: Endpoint },
  source: Endpoint,
) {
  return (
    !!journey.destination &&
    journey.destination.repositoryId !== source.repositoryId &&
    journey.id === row.id &&
    journey.from === row.from &&
    journey.origin.ownerId === source.ownerId &&
    journey.origin.repositoryId === source.repositoryId &&
    journey.origin.ownerGeneration === source.ownerGeneration &&
    row.destination?.ownerId === journey.destination.ownerId &&
    row.destination.repositoryId === journey.destination.repositoryId &&
    row.destination.ownerGeneration === journey.destination.ownerGeneration
  )
}
