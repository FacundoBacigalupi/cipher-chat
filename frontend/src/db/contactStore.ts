import { getDb, ContactRecord } from './indexedDb'

export async function saveContact(contact: ContactRecord): Promise<void> {
  const db = await getDb()
  await db.put('contacts', contact)
}

export async function loadContact(userId: string): Promise<ContactRecord | null> {
  const db = await getDb()
  return (await db.get('contacts', userId)) ?? null
}

export async function loadAllContacts(): Promise<ContactRecord[]> {
  const db = await getDb()
  return db.getAll('contacts')
}

export async function markContactVerified(userId: string): Promise<void> {
  const db = await getDb()
  const contact = await db.get('contacts', userId)
  if (!contact) return
  await db.put('contacts', { ...contact, verified: true, keyChangedAt: null })
}

export async function recordKeyChange(
  userId: string,
  newFingerprint: string,
): Promise<void> {
  const db = await getDb()
  const contact = await db.get('contacts', userId)
  if (!contact) return
  await db.put('contacts', {
    ...contact,
    fingerprint: newFingerprint,
    verified: false,
    keyChangedAt: Date.now(),
  })
}
