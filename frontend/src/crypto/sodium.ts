import _sodium from 'libsodium-wrappers-sumo'

let ready = false

export async function initSodium(): Promise<typeof _sodium> {
  if (!ready) {
    await _sodium.ready
    ready = true
  }
  return _sodium
}

export type Sodium = typeof _sodium
