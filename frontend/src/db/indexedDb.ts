import { openDB, DBSchema, IDBPDatabase } from 'idb'

interface CipherChatDB extends DBSchema {
  privateKeys: {
    key: string
    value: { id: string; data: string }
  }
  sessions: {
    key: string   // conversationId + ':' + deviceId
    value: SessionRecord
    indexes: { byConversation: string }
  }
  messages: {
    key: string   // messageId
    value: MessageRecord
    indexes: { byConversation: [string, number] }
  }
  contacts: {
    key: string   // userId
    value: ContactRecord
  }
}

export interface SessionRecord {
  id: string           // conversationId:deviceId
  conversationId: string
  deviceId: string
  ratchetState: string  // JSON of RatchetState
  createdAt: number
  updatedAt: number
}

export interface MessageRecord {
  id: string
  conversationId: string
  senderId: string
  plaintext: string
  timestamp: number
  expiresAt: number | null
  status: 'sent' | 'delivered' | 'read'
  system?: boolean
}

export interface ContactRecord {
  userId: string
  username: string
  fingerprint: string
  verified: boolean
  keyChangedAt: number | null
}

let db: IDBPDatabase<CipherChatDB> | null = null

export async function getDb(): Promise<IDBPDatabase<CipherChatDB>> {
  if (db) return db
  db = await openDB<CipherChatDB>('cipher-chat', 1, {
    upgrade(database) {
      database.createObjectStore('privateKeys', { keyPath: 'id' })

      const sessions = database.createObjectStore('sessions', { keyPath: 'id' })
      sessions.createIndex('byConversation', 'conversationId')

      const messages = database.createObjectStore('messages', { keyPath: 'id' })
      messages.createIndex('byConversation', ['conversationId', 'timestamp'])

      database.createObjectStore('contacts', { keyPath: 'userId' })
    },
  })
  return db
}
