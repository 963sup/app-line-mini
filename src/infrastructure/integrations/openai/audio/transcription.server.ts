import { mediaFile } from '../transport/media-file.server.ts'
import { invalidMedia, mediaFailure } from '../transport/classify-error.ts'
import { requestOpenAI } from '../transport/execute-request.server.ts'
import { transcriptionRequest } from './transcription.request.ts'

export async function transcribeAudio(bytes: Buffer) {
  const file = mediaFile('audio', bytes)
  if (!file || !(file instanceof File)) return file
  try {
    const response = await requestOpenAI(
      'audio/transcriptions',
      transcriptionRequest(file),
      mediaFailure,
    )
    return { text: (await response.json()).text as unknown }
  } catch (error) {
    if (error === invalidMedia) return null
    throw error
  }
}
