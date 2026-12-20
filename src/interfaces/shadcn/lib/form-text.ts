/** Read text controls without serializing uploaded files as "[object File]". */
export function formText(value: FormDataEntryValue | null): string {
  return typeof value === 'string' ? value : ''
}
