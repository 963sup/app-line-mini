export function transcriptionRequest(file: File) {
  const body = new FormData()
  body.set('file', file)
  body.set('model', 'gpt-4o-mini-transcribe')
  return body
}
