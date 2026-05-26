import { describe, it, expect, beforeAll } from 'vitest'
import { initSodium } from '../sodium'
import { generateIdentityKeys } from '../keyGeneration'

beforeAll(async () => {
  await initSodium()
})

describe('generateIdentityKeys', () => {
  it('produces distinct signing and DH key pairs', async () => {
    const keys = await generateIdentityKeys()
    expect(keys.signingPublicKey).not.toBe(keys.dhPublicKey)
    expect(keys.signingPrivateKey).not.toBe(keys.dhPrivateKey)
  })

  it('produces a 64-char hex fingerprint', async () => {
    const keys = await generateIdentityKeys()
    expect(keys.fingerprint).toMatch(/^[0-9a-f]{64}$/)
  })

  it('different calls produce different keys', async () => {
    const a = await generateIdentityKeys()
    const b = await generateIdentityKeys()
    expect(a.fingerprint).not.toBe(b.fingerprint)
  })
})
