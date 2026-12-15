export function appendMention(text: string, id: string) {
  const token = '@{' + id + '}'
  const next = text ? text + ' ' + token : token
  return next.length <= 8192 ? next : text
}
