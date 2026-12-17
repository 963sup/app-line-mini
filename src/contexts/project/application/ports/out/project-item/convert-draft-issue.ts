export type ConversionIntent = { projectId: string; itemId: string; repositoryId: string }
export type Conversion = (intent: ConversionIntent) => Promise<boolean>
