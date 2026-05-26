/**
 * Encrypted key backup / import.
 * Private keys are exported as a JSON blob encrypted with XChaCha20-Poly1305
 * using a key derived from a user-supplied passphrase via Argon2id.
 * The exported blob contains: salt (hex) + nonce (hex) + ciphertext (base64).
 */
import { initSodium } from './sodium'
import { toBase64, fromBase64 } from './encoding'

export interface KeyBackupPayload {
  version: 1
  salt: string         // hex, 16 bytes
  nonce: string        // hex, 24 bytes
  ciphertext: string   // base64
}

export async function exportKeys(
  privateKeys: Record<string, string>,
  passphrase: string,
): Promise<KeyBackupPayload> {
  const sodium = await initSodium()

  const salt = sodium.randombytes_buf(sodium.crypto_pwhash_SALTBYTES)
  const key = sodium.crypto_pwhash(
    32,
    passphrase,
    salt,
    sodium.crypto_pwhash_OPSLIMIT_INTERACTIVE,
    sodium.crypto_pwhash_MEMLIMIT_INTERACTIVE,
    sodium.crypto_pwhash_ALG_ARGON2ID13,
  )

  const nonce = sodium.randombytes_buf(sodium.crypto_aead_xchacha20poly1305_ietf_NPUBBYTES)
  const plaintext = new TextEncoder().encode(JSON.stringify(privateKeys))
  const ciphertext = sodium.crypto_aead_xchacha20poly1305_ietf_encrypt(
    plaintext, null, null, nonce, key,
  )

  key.fill(0)

  return {
    version: 1,
    salt: toHex(salt),
    nonce: toHex(nonce),
    ciphertext: toBase64(ciphertext),
  }
}

export async function importKeys(
  payload: KeyBackupPayload,
  passphrase: string,
): Promise<Record<string, string>> {
  const sodium = await initSodium()

  if (payload.version !== 1) throw new Error('Unsupported backup version')

  const salt = fromHex(payload.salt)
  const nonce = fromHex(payload.nonce)
  const ciphertext = fromBase64(payload.ciphertext)

  const key = sodium.crypto_pwhash(
    32,
    passphrase,
    salt,
    sodium.crypto_pwhash_OPSLIMIT_INTERACTIVE,
    sodium.crypto_pwhash_MEMLIMIT_INTERACTIVE,
    sodium.crypto_pwhash_ALG_ARGON2ID13,
  )

  let plaintext: Uint8Array
  try {
    plaintext = sodium.crypto_aead_xchacha20poly1305_ietf_decrypt(
      null, ciphertext, null, nonce, key,
    )
  } catch {
    key.fill(0)
    throw new Error('Decryption failed — wrong passphrase or corrupted backup')
  }

  key.fill(0)
  return JSON.parse(new TextDecoder().decode(plaintext))
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('')
}

function fromHex(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2)
  for (let i = 0; i < hex.length; i += 2)
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16)
  return bytes
}
