import { mediaFile } from '../transport/openai-media-file.server.ts'
import { invalidMedia, mediaFailure } from '../transport/openai-classify-error.protocol.ts'
import { requestOpenAI } from '../transport/openai-execute-request.server.ts'
import { transcriptionRequest } from './openai-transcription.request.ts'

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
