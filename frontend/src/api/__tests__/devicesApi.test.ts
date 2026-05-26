import { beforeEach, describe, expect, it, type Mock, vi } from 'vitest'
import http from '../httpClient'
import {
  getPreKeyBundle,
  requestDeviceVerificationCode,
  revokeDevice,
  uploadOneTimePreKeys,
} from '../devicesApi'

vi.mock('../httpClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}))

describe('devicesApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('requests pre-key bundles with consume flag', async () => {
    const bundle = {
      identitySigningPublicKey: 'signing',
      identityDhPublicKey: 'dh',
      signedPreKeyId: 1,
      signedPreKeyPublicKey: 'spk',
      signedPreKeySignature: 'sig',
      oneTimePreKeyId: null,
      oneTimePreKeyPublicKey: null,
    }
    ;(http.get as Mock).mockResolvedValue({ data: bundle })

    await expect(getPreKeyBundle('d1', false)).resolves.toBe(bundle)

    expect(http.get).toHaveBeenCalledWith('/devices/d1/prekey-bundle', {
      params: { consumeOneTimePreKey: false },
    })
  })

  it('uploads one-time prekeys with the expected payload', async () => {
    ;(http.post as Mock).mockResolvedValue({})

    await uploadOneTimePreKeys('d1', [{ keyId: 1, publicKey: 'pub' }])

    expect(http.post).toHaveBeenCalledWith('/devices/d1/one-time-prekeys', {
      oneTimePreKeys: [{ keyId: 1, publicKey: 'pub' }],
    })
  })

  it('requests verification codes and sends them when revoking a device', async () => {
    ;(http.post as Mock).mockResolvedValue({ data: { message: 'sent', devCode: '123456' } })
    ;(http.delete as Mock).mockResolvedValue({})

    await expect(requestDeviceVerificationCode()).resolves.toEqual({ message: 'sent', devCode: '123456' })
    await revokeDevice('d1', '123456')

    expect(http.post).toHaveBeenCalledWith('/devices/verification-code')
    expect(http.delete).toHaveBeenCalledWith('/devices/d1', {
      data: { verificationCode: '123456' },
    })
  })
})
