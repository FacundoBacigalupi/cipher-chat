import { getDb } from './indexedDb'
import type { MessageRecord } from './indexedDb'

export type { MessageRecord } from './indexedDb'

export async function saveMessage(msg: MessageRecord): Promise<void> {
  const db = await getDb()
  await db.put('messages', msg)
}

export async function loadMessage(messageId: string): Promise<MessageRecord | null> {
  const db = await getDb()
  return (await db.get('messages', messageId)) ?? null
}

export async function loadMessages(
  conversationId: string,
  limit = 50,
  beforeTimestamp?: number,
): Promise<MessageRecord[]> {
  const db = await getDb()
  const tx = db.transaction('messages', 'readonly')
  const index = tx.store.index('byConversation')

  const upper = beforeTimestamp ?? Date.now() + 1000
  const range = IDBKeyRange.bound([conversationId, 0], [conversationId, upper])
  const cursor = await index.openCursor(range, 'prev')
  const results: MessageRecord[] = []

  let c = cursor
  while (c && results.length < limit) {
    results.push(c.value)
    c = await c.continue()
  }
  await tx.done
  return results.reverse()
}

export async function deleteExpiredMessages(): Promise<void> {
  const db = await getDb()
  const all = await db.getAll('messages')
  const now = Date.now()
  const tx = db.transaction('messages', 'readwrite')
  await Promise.all(
    all
      .filter((m) => m.expiresAt !== null && m.expiresAt < now)
      .map((m) => tx.store.delete(m.id)),
  )
  await tx.done
}

export async function removeMessage(messageId: string): Promise<void> {
  const db = await getDb()
  await db.delete('messages', messageId)
}

export async function updateMessageStatus(messageId: string, status: MessageRecord['status']): Promise<void> {
  const db = await getDb()
  const msg = await db.get('messages', messageId)
  if (msg) await db.put('messages', { ...msg, status })
}

export async function markConversationRead(conversationId: string, currentUserId: string): Promise<void> {
  const db = await getDb()
  const messages = await loadMessages(conversationId, 100)
  const tx = db.transaction('messages', 'readwrite')
  await Promise.all(
    messages
      .filter((m) => m.senderId !== currentUserId && m.status !== 'read')
      .map((m) => tx.store.put({ ...m, status: 'read' })),
  )
  await tx.done
}
