/**
 * X3DH-inspired session initiation (sender side).
 * Derives a 32-byte shared secret from four DH operations:
 *   DH1 = IK_sender_dh  × SPK_recipient
 *   DH2 = EK_ephemeral  × IK_recipient_dh
 *   DH3 = EK_ephemeral  × SPK_recipient
 *   DH4 = EK_ephemeral  × OTK_recipient  (if present)
 *
 * Output: HKDF(DH1 || DH2 || DH3 [|| DH4], "CipherChat-X3DH-v1")
 */
import { initSodium } from './sodium'
import { fromBase64, toBase64, concat } from './encoding'

export interface PreKeyBundle {
  identitySigningPublicKey: string  // base64 Ed25519 — for signature verification
  identityDhPublicKey: string       // base64 X25519
  signedPreKeyId: number
  signedPreKeyPublicKey: string     // base64 X25519
  signedPreKeySignature: string     // base64 — sig over signedPreKeyPublicKey
  oneTimePreKeyId: number | null
  oneTimePreKeyPublicKey: string | null
}

export interface X3DHResult {
  sharedSecret: string    // base64, 32 bytes — root key seed for ratchet
  ephemeralPublicKey: string  // base64 — must be sent to recipient in header
  usedOneTimePreKeyId: number | null
}

const HKDF_INFO = new TextEncoder().encode('CipherChat-X3DH-v1')
const HKDF_SALT = new Uint8Array(32) // zero salt

async function hkdf(sodium: Awaited<ReturnType<typeof initSodium>>, ikm: Uint8Array): Promise<Uint8Array> {
  // HKDF-Extract: PRK = HMAC-SHA256(key=salt, msg=IKM) → 32 bytes
  const prk = sodium.crypto_auth_hmacsha256(ikm, HKDF_SALT)
  // HKDF-Expand: OKM = HMAC-SHA256(key=PRK, msg=info||0x01) → 32 bytes
  const okm = sodium.crypto_auth_hmacsha256(concat(HKDF_INFO, new Uint8Array([1])), prk)
  return okm
}

export async function x3dhSend(
  senderDhPrivateKeyB64: string,
  bundle: PreKeyBundle,
): Promise<X3DHResult> {
  const sodium = await initSodium()

  // Verify signed prekey signature
  const spkBytes = fromBase64(bundle.signedPreKeyPublicKey)
  const sigBytes = fromBase64(bundle.signedPreKeySignature)
  const identitySigningPub = fromBase64(bundle.identitySigningPublicKey)
  const valid = sodium.crypto_sign_verify_detached(sigBytes, spkBytes, identitySigningPub)
  if (!valid) throw new Error('Invalid signed prekey signature — possible key tampering')

  // Generate ephemeral key pair
  const ephKp = sodium.crypto_box_keypair()

  const senderDhPriv = fromBase64(senderDhPrivateKeyB64)
  const recipientDhPub = fromBase64(bundle.identityDhPublicKey)
  const spkPub = fromBase64(bundle.signedPreKeyPublicKey)

  const dh1 = sodium.crypto_scalarmult(senderDhPriv, spkPub)
  const dh2 = sodium.crypto_scalarmult(ephKp.privateKey, recipientDhPub)
  const dh3 = sodium.crypto_scalarmult(ephKp.privateKey, spkPub)

  let ikm = concat(dh1, dh2, dh3)

  let usedOtkId: number | null = null
  if (bundle.oneTimePreKeyPublicKey && bundle.oneTimePreKeyId !== null) {
    const otkPub = fromBase64(bundle.oneTimePreKeyPublicKey)
    const dh4 = sodium.crypto_scalarmult(ephKp.privateKey, otkPub)
    ikm = concat(ikm, dh4)
    usedOtkId = bundle.oneTimePreKeyId
  }

  const sharedSecret = await hkdf(sodium, ikm)

  return {
    sharedSecret: toBase64(sharedSecret),
    ephemeralPublicKey: toBase64(ephKp.publicKey),
    usedOneTimePreKeyId: usedOtkId,
  }
}

export async function x3dhReceive(
  recipientDhPrivateKeyB64: string,
  recipientSpkPrivateKeyB64: string,
  recipientOtkPrivateKeyB64: string | null,
  senderDhPublicKeyB64: string,
  ephemeralPublicKeyB64: string,
): Promise<string> {
  const sodium = await initSodium()

  const recipientDhPriv = fromBase64(recipientDhPrivateKeyB64)
  const recipientSpkPriv = fromBase64(recipientSpkPrivateKeyB64)
  const senderDhPub = fromBase64(senderDhPublicKeyB64)
  const ephPub = fromBase64(ephemeralPublicKeyB64)

  // Mirror of sender's DH operations
  const dh1 = sodium.crypto_scalarmult(recipientSpkPriv, senderDhPub)
  const dh2 = sodium.crypto_scalarmult(recipientDhPriv, ephPub)
  const dh3 = sodium.crypto_scalarmult(recipientSpkPriv, ephPub)

  let ikm = concat(dh1, dh2, dh3)

  if (recipientOtkPrivateKeyB64) {
    const otkPriv = fromBase64(recipientOtkPrivateKeyB64)
    const dh4 = sodium.crypto_scalarmult(otkPriv, ephPub)
    ikm = concat(ikm, dh4)
  }

  const sharedSecret = await hkdf(sodium, ikm)
  return toBase64(sharedSecret)
}
