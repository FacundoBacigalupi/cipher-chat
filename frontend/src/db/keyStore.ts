import { getDb } from './indexedDb'

// Keys are stored as named blobs — the server never sees any of these values.
const IDENTITY_SIGNING_PRIVATE = 'identity:signing:private'
const IDENTITY_DH_PRIVATE = 'identity:dh:private'

export async function storePrivateKey(id: string, value: string): Promise<void> {
  const db = await getDb()
  await db.put('privateKeys', { id, data: value })
}

export async function loadPrivateKey(id: string): Promise<string | null> {
  const db = await getDb()
  const rec = await db.get('privateKeys', id)
  return rec?.data ?? null
}

export async function storeIdentityKeys(
  signingPrivate: string,
  dhPrivate: string,
): Promise<void> {
  await storePrivateKey(IDENTITY_SIGNING_PRIVATE, signingPrivate)
  await storePrivateKey(IDENTITY_DH_PRIVATE, dhPrivate)
}

export async function loadIdentitySigningKey(): Promise<string | null> {
  return loadPrivateKey(IDENTITY_SIGNING_PRIVATE)
}

export async function loadIdentityDhKey(): Promise<string | null> {
  return loadPrivateKey(IDENTITY_DH_PRIVATE)
}

const HISTORY_DH_PRIVATE = 'history:dh:private'

export async function storeHistoryPrivateKey(privateKey: string): Promise<void> {
  await storePrivateKey(HISTORY_DH_PRIVATE, privateKey)
}

export async function loadHistoryPrivateKey(): Promise<string | null> {
  return loadPrivateKey(HISTORY_DH_PRIVATE)
}

export function spkPrivateKeyId(keyId: number): string {
  return `spk:${keyId}:private`
}

export function otkPrivateKeyId(keyId: number): string {
  return `otk:${keyId}:private`
}

export async function deletePrivateKey(id: string): Promise<void> {
  const db = await getDb()
  await db.delete('privateKeys', id)
}

export async function getAllPrivateKeys(): Promise<Record<string, string>> {
  const db = await getDb()
  const all = await db.getAll('privateKeys')
  return Object.fromEntries(all.map((r) => [r.id, r.data]))
}

export async function restorePrivateKeys(keys: Record<string, string>): Promise<void> {
  const db = await getDb()
  const tx = db.transaction('privateKeys', 'readwrite')
  await Promise.all(
    Object.entries(keys).map(([id, data]) => tx.store.put({ id, data })),
  )
  await tx.done
}
