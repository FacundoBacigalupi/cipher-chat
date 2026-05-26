import { initSodium } from './sodium'
import { toBase64 } from './encoding'

export interface HistoryKeyPair {
  publicKey: string
  privateKey: string
}

/**
 * Deterministically derives a stable X25519 history key pair from the user's password and email.
 * Used to encrypt/decrypt history envelopes for new-device restore.
 * The private key is stored only in IndexedDB; only the public key reaches the server.
 */
export async function deriveHistoryKeyPair(password: string, email: string): Promise<HistoryKeyPair> {
  const sodium = await initSodium()
  // 16-byte Argon2id salt derived from the email (deterministic, unique per user)
  const salt = sodium.crypto_generichash(16, new TextEncoder().encode(email.toLowerCase()))
  const seed = sodium.crypto_pwhash(
    32,
    password,
    salt,
    sodium.crypto_pwhash_OPSLIMIT_INTERACTIVE,
    sodium.crypto_pwhash_MEMLIMIT_INTERACTIVE,
    sodium.crypto_pwhash_ALG_ARGON2ID13,
  )
  const kp = sodium.crypto_box_seed_keypair(seed)
  return { publicKey: toBase64(kp.publicKey), privateKey: toBase64(kp.privateKey) }
}

export interface IdentityKeyPair {
  signingPublicKey: string    // Ed25519 public — base64
  signingPrivateKey: string   // Ed25519 private — base64 (never sent to server)
  dhPublicKey: string         // X25519 public — base64
  dhPrivateKey: string        // X25519 private — base64 (never sent to server)
  fingerprint: string         // hex SHA-512/256 of both public keys
}

export async function generateIdentityKeys(): Promise<IdentityKeyPair> {
  const sodium = await initSodium()

  const signingKp = sodium.crypto_sign_keypair()
  const dhKp = sodium.crypto_box_keypair()

  const fpBytes = sodium.crypto_generichash(
    32,
    new Uint8Array([...signingKp.publicKey, ...dhKp.publicKey]),
  )
  const fingerprint = Array.from(fpBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')

  return {
    signingPublicKey: toBase64(signingKp.publicKey),
    signingPrivateKey: toBase64(signingKp.privateKey),
    dhPublicKey: toBase64(dhKp.publicKey),
    dhPrivateKey: toBase64(dhKp.privateKey),
    fingerprint,
  }
}
