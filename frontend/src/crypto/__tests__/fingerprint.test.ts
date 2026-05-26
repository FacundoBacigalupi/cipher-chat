import { beforeAll, describe, expect, it } from 'vitest'
import { computeDeviceFingerprint, computeSafetyNumber } from '../fingerprint'
import { generateIdentityKeys } from '../keyGeneration'
import { initSodium } from '../sodium'

beforeAll(async () => {
  await initSodium()
})

describe('fingerprint', () => {
  it('computes a deterministic 64-character hex device fingerprint', async () => {
    const keys = await generateIdentityKeys()

    const first = await computeDeviceFingerprint(keys.signingPublicKey, keys.dhPublicKey)
    const second = await computeDeviceFingerprint(keys.signingPublicKey, keys.dhPublicKey)

    expect(first).toBe(second)
    expect(first).toMatch(/^[0-9a-f]{64}$/)
  })

  it('changes the device fingerprint when a public key changes', async () => {
    const alice = await generateIdentityKeys()
    const bob = await generateIdentityKeys()

    const aliceFingerprint = await computeDeviceFingerprint(alice.signingPublicKey, alice.dhPublicKey)
    const mixedFingerprint = await computeDeviceFingerprint(alice.signingPublicKey, bob.dhPublicKey)

    expect(aliceFingerprint).not.toBe(mixedFingerprint)
  })

  it('formats safety numbers as grouped five-digit chunks', async () => {
    const safetyNumber = await computeSafetyNumber('a'.repeat(64), 'b'.repeat(64))

    expect(safetyNumber).toMatch(/^\d{5}( \d{5}){5}$/)
  })
})
