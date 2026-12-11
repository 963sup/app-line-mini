/** Shared prefix for direct Tools queries belonging to the current subject. */
export const nativeToolsKey = (subject: string) => ['tools.native', subject] as const
