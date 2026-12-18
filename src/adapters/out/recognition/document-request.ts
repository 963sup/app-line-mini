/** File extraction capability supplied by the composition root. */
export type Recognize = (
  file: File,
  options: {
    filename: string
    timeoutMs?: number
    signal?: AbortSignal
    prompt: string
    name: string
    schema: object
  },
) => Promise<unknown>
