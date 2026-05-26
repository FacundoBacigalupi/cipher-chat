import { describe, it, expect, beforeAll } from 'vitest'
import { initSodium } from '../sodium'
import { exportKeys, importKeys } from '../keyBackup'

beforeAll(async () => {
  await initSodium()
})

describe('key backup', () => {
  const sampleKeys = {
    'identity:signing:private': 'c2lnbmluZ3ByaXZhdGU=',
    'identity:dh:private': 'ZGhwcml2YXRl',
    'spk:1:private': 'c3BrcHJpdmF0ZQ==',
  }

  it('exports and re-imports keys with correct passphrase', async () => {
    const payload = await exportKeys(sampleKeys, 'correct-horse-battery-staple')
    expect(payload.version).toBe(1)
    expect(payload.salt).toMatch(/^[0-9a-f]+$/)

    const restored = await importKeys(payload, 'correct-horse-battery-staple')
    expect(restored).toEqual(sampleKeys)
  })

  it('fails to import with wrong passphrase', async () => {
    const payload = await exportKeys(sampleKeys, 'right-passphrase')
    await expect(importKeys(payload, 'wrong-passphrase')).rejects.toThrow('Decryption failed')
  })

  it('fails on unsupported version', async () => {
    const payload = await exportKeys(sampleKeys, 'pass')
    const tampered = { ...payload, version: 99 as 1 }
    await expect(importKeys(tampered, 'pass')).rejects.toThrow('Unsupported backup version')
  })

  it('encrypted payload does not contain raw key material', async () => {
    const payload = await exportKeys(sampleKeys, 'pass')
    const raw = JSON.stringify(payload)
    for (const v of Object.values(sampleKeys)) {
      expect(raw).not.toContain(v)
    }
  })
})
