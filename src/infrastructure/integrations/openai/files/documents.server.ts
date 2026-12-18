import { configured as hasKey } from '../transport/openai-config.server.ts'
import { invalidMedia, mediaFailure } from '../transport/classify-error.ts'
import { MissingStructuredOutput } from '../transport/openai-error.ts'
import { recognizeDocument } from './responses.request.server.ts'
import { mediaFile } from '../transport/media-file.server.ts'

export const documentRecognition = {
  configured: hasKey,
  recognize: recognizeDocument,
  missingOutput: (error: unknown) => error instanceof MissingStructuredOutput,
}

export async function readDocument(
  kind: 'image' | 'pdf',
  bytes: Buffer,
  task: { prompt: string; name: string; schema: object },
) {
  const file = mediaFile(kind, bytes)
  if (!file || !(file instanceof File)) return file
  try {
    const result = await recognizeDocument(file, { filename: file.name, ...task }, mediaFailure)
    return {
      text: result && typeof result === 'object' && 'text' in result ? result.text : undefined,
    }
  } catch (error) {
    if (error === invalidMedia) return null
    throw error
  }
}
