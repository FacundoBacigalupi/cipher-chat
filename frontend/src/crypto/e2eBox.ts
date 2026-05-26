import { initSodium } from './sodium'
import { fromBase64, toBase64 } from './encoding'

const HKDF_SALT = new Uint8Array(32)
const HKDF_INFO = new TextEncoder().encode('CipherChat-box-v1')

async function deriveKey(myDhPrivB64: string, remoteDhPubB64: string): Promise<Uint8Array> {
  const sodium = await initSodium()
  const sharedSecret = sodium.crypto_scalarmult(fromBase64(myDhPrivB64), fromBase64(remoteDhPubB64))
  const prk = sodium.crypto_auth_hmacsha256(sharedSecret, HKDF_SALT)
  const infoWithCounter = new Uint8Array(HKDF_INFO.length + 1)
  infoWithCounter.set(HKDF_INFO)
  infoWithCounter[HKDF_INFO.length] = 0x01
  return sodium.crypto_auth_hmacsha256(infoWithCounter, prk)
}

/** Encrypt plaintext using DH(senderDhPriv, recipientDhPub) + HKDF-SHA256 + ChaCha20-Poly1305-IETF. */
export async function encryptForKey(
  plaintext: string,
  recipientDhPubB64: string,
  senderDhPrivB64: string,
): Promise<{ ciphertext: string; nonce: string }> {
  const sodium = await initSodium()
  const key = await deriveKey(senderDhPrivB64, recipientDhPubB64)
  const nonce = sodium.randombytes_buf(12)
  const ciphertextBytes = sodium.crypto_aead_chacha20poly1305_ietf_encrypt(
    new TextEncoder().encode(plaintext),
    null,
    null,
    nonce,
    key,
  )
  return { ciphertext: toBase64(ciphertextBytes), nonce: toBase64(nonce) }
}

/** Decrypt using DH(myDhPriv, senderDhPub) + HKDF-SHA256 + ChaCha20-Poly1305-IETF. */
export async function decryptFromKey(
  ciphertextB64: string,
  nonceB64: string,
  senderDhPubB64: string,
  myDhPrivB64: string,
): Promise<string> {
  const sodium = await initSodium()
  const key = await deriveKey(myDhPrivB64, senderDhPubB64)
  const plaintext = sodium.crypto_aead_chacha20poly1305_ietf_decrypt(
    null,
    fromBase64(ciphertextB64),
    null,
    fromBase64(nonceB64),
    key,
  )
  return new TextDecoder().decode(plaintext)
}
