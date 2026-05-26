import { describe, it, expect, beforeAll } from 'vitest'
import { initSodium } from '../sodium'
import { generateIdentityKeys } from '../keyGeneration'
import { toBase64 } from '../encoding'
import { x3dhSend, x3dhReceive, PreKeyBundle } from '../x3dh'

beforeAll(async () => {
  await initSodium()
})

async function generateSignedPreKey(signingPrivateKeyB64: string, keyId: number) {
  const sodium = await initSodium()
  const { fromBase64 } = await import('../encoding')
  const kp = sodium.crypto_box_keypair()
  const signature = sodium.crypto_sign_detached(kp.publicKey, fromBase64(signingPrivateKeyB64))
  return { keyId, publicKey: toBase64(kp.publicKey), privateKey: toBase64(kp.privateKey), signature: toBase64(signature) }
}

async function generateOneTimePreKeys(startId: number, count: number) {
  const sodium = await initSodium()
  const keys = []
  for (let i = 0; i < count; i++) {
    const kp = sodium.crypto_box_keypair()
    keys.push({ keyId: startId + i, publicKey: toBase64(kp.publicKey), privateKey: toBase64(kp.privateKey) })
  }
  return keys
}

describe('X3DH', () => {
  it('sender and receiver derive the same shared secret (with OTK)', async () => {
    const bob = await generateIdentityKeys()
    const spk = await generateSignedPreKey(bob.signingPrivateKey, 1)
    const otks = await generateOneTimePreKeys(1, 1)

    const bundle: PreKeyBundle = {
      identitySigningPublicKey: bob.signingPublicKey,
      identityDhPublicKey: bob.dhPublicKey,
      signedPreKeyId: spk.keyId,
      signedPreKeyPublicKey: spk.publicKey,
      signedPreKeySignature: spk.signature,
      oneTimePreKeyId: otks[0].keyId,
      oneTimePreKeyPublicKey: otks[0].publicKey,
    }

    const alice = await generateIdentityKeys()
    const { sharedSecret, ephemeralPublicKey } = await x3dhSend(alice.dhPrivateKey, bundle)

    const bobSecret = await x3dhReceive(
      bob.dhPrivateKey,
      spk.privateKey,
      otks[0].privateKey,
      alice.dhPublicKey,
      ephemeralPublicKey,
    )

    expect(sharedSecret).toBe(bobSecret)
  })

  it('sender and receiver derive the same shared secret (without OTK)', async () => {
    const bob = await generateIdentityKeys()
    const spk = await generateSignedPreKey(bob.signingPrivateKey, 1)

    const bundle: PreKeyBundle = {
      identitySigningPublicKey: bob.signingPublicKey,
      identityDhPublicKey: bob.dhPublicKey,
      signedPreKeyId: spk.keyId,
      signedPreKeyPublicKey: spk.publicKey,
      signedPreKeySignature: spk.signature,
      oneTimePreKeyId: null,
      oneTimePreKeyPublicKey: null,
    }

    const alice = await generateIdentityKeys()
    const { sharedSecret, ephemeralPublicKey } = await x3dhSend(alice.dhPrivateKey, bundle)

    const bobSecret = await x3dhReceive(
      bob.dhPrivateKey,
      spk.privateKey,
      null,
      alice.dhPublicKey,
      ephemeralPublicKey,
    )

    expect(sharedSecret).toBe(bobSecret)
  })

  it('rejects tampered signed prekey', async () => {
    const bob = await generateIdentityKeys()
    const spk = await generateSignedPreKey(bob.signingPrivateKey, 1)
    const mallory = await generateIdentityKeys()

    const bundle: PreKeyBundle = {
      identitySigningPublicKey: bob.signingPublicKey,
      identityDhPublicKey: bob.dhPublicKey,
      signedPreKeyId: 1,
      signedPreKeyPublicKey: mallory.dhPublicKey,
      signedPreKeySignature: spk.signature,
      oneTimePreKeyId: null,
      oneTimePreKeyPublicKey: null,
    }

    const alice = await generateIdentityKeys()
    await expect(x3dhSend(alice.dhPrivateKey, bundle)).rejects.toThrow('Invalid signed prekey signature')
  })
})
