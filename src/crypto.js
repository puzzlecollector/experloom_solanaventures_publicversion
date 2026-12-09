// Local phone previews often use an HTTP LAN address, where SubtleCrypto and
// randomUUID are unavailable. Keep real SHA-256 and secure IDs in that context.
export function randomId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  const bytes = new Uint8Array(16)
  globalThis.crypto.getRandomValues(bytes)
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export async function sha256Bytes(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input)
  if (globalThis.crypto?.subtle) {
    return new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', bytes))
  }
  const { sha256 } = await import('@noble/hashes/sha2.js')
  const hash = sha256.create()
  const chunkSize = 1024 * 1024
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    hash.update(bytes.subarray(offset, offset + chunkSize))
    if (offset && offset % (chunkSize * 4) === 0) {
      await new Promise((resolve) => setTimeout(resolve, 0))
    }
  }
  return hash.digest()
}
