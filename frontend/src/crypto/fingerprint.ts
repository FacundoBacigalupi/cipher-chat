import { initSodium } from './sodium'
import { fromBase64 } from './encoding'

/**
 * Compute a human-readable safety number from two devices' fingerprints.
 * Each fingerprint is hex(BLAKE2b-256(signingPub || dhPub)).
 * The safety number is the XOR of both fingerprints, formatted as 12 groups
 * of 5 decimal digits (like Signal) for visual comparison.
 */
export async function computeSafetyNumber(
  localFingerprint: string,
  remoteFingerprint: string,
): Promise<string> {
  const sodium = await initSodium()

  const localBytes = fromHexString(localFingerprint)
  const remoteBytes = fromHexString(remoteFingerprint)

  const combined = new Uint8Array(localBytes.length)
  for (let i = 0; i < localBytes.length; i++) {
    combined[i] = localBytes[i] ^ remoteBytes[i]
  }

  const hash = sodium.crypto_generichash(30, combined)

  const groups: string[] = []
  for (let i = 0; i < 30; i += 5) {
    const chunk = hash.slice(i, i + 5)
    const num = chunk.reduce((acc, b) => acc * 256 + b, 0)
    groups.push(String(num % 100000).padStart(5, '0'))
  }
  return groups.join(' ')
}

function fromHexString(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2)
  for (let i = 0; i < hex.length; i += 2)
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16)
  return bytes
}

export async function computeDeviceFingerprint(
  signingPublicKeyB64: string,
  dhPublicKeyB64: string,
): Promise<string> {
  const sodium = await initSodium()
  const sigPub = fromBase64(signingPublicKeyB64)
  const dhPub = fromBase64(dhPublicKeyB64)

  const combined = new Uint8Array(sigPub.length + dhPub.length)
  combined.set(sigPub, 0)
  combined.set(dhPub, sigPub.length)

  const hash = sodium.crypto_generichash(32, combined)
  return Array.from(hash).map((b) => b.toString(16).padStart(2, '0')).join('')
}
