import { describe, it, expect } from 'vitest'
import { toBase64, fromBase64, toHex, fromHex, concat } from '../encoding'

describe('encoding', () => {
  it('round-trips base64', () => {
    const bytes = new Uint8Array([72, 101, 108, 108, 111])
    expect(fromBase64(toBase64(bytes))).toEqual(bytes)
  })

  it('round-trips hex', () => {
    const bytes = new Uint8Array([0xde, 0xad, 0xbe, 0xef])
    expect(fromHex(toHex(bytes))).toEqual(bytes)
    expect(toHex(bytes)).toBe('deadbeef')
  })

  it('concat joins arrays', () => {
    const a = new Uint8Array([1, 2])
    const b = new Uint8Array([3, 4])
    expect(concat(a, b)).toEqual(new Uint8Array([1, 2, 3, 4]))
  })

  it('handles empty arrays', () => {
    expect(toBase64(new Uint8Array([]))).toBe('')
    expect(fromBase64('')).toEqual(new Uint8Array([]))
    expect(concat()).toEqual(new Uint8Array([]))
  })
})
