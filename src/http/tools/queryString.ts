
export function stringifyQuery(obj: Record<string, any>): string {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj))
    return ''

  return Object.entries(obj)
    .filter(([_, value]) => value !== undefined && value !== null)
    .map(([key, value]) => {

      const encodedKey = encodeURIComponent(key)


      if (Array.isArray(value)) {
        return value
          .filter(item => item !== undefined && item !== null)
          .map(item => `${encodedKey}=${encodeURIComponent(item)}`)
          .join('&')
      }


      return `${encodedKey}=${encodeURIComponent(value)}`
    })
    .join('&')
}
