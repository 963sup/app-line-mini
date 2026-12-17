export function coordinates(text: string): [number, number] | undefined {
  const parts = text.split(',').map((part) => part.trim())
  if (parts.length !== 2 || parts.some((part) => !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(part)))
    return
  const [lat, lng] = parts.map(Number)
  if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return [lat, lng]
}
