import { describe, expect, it } from 'vitest'
import { initials, THEME_KEY } from '../profilePrefs'

describe('profilePrefs', () => {
  it('returns uppercase initials from the first two username characters', () => {
    expect(initials('alice')).toBe('AL')
    expect(initials('b')).toBe('B')
  })

  it('falls back to U when username is missing', () => {
    expect(initials(null)).toBe('U')
    expect(initials('')).toBe('U')
  })

  it('uses the stable local storage key for theme preferences', () => {
    expect(THEME_KEY).toBe('cipher-theme')
  })
})
