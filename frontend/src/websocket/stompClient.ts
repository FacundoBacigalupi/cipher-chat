import { Client, StompSubscription } from '@stomp/stompjs'
import SockJS from 'sockjs-client'

let client: Client | null = null
const subscriptions: Map<string, StompSubscription> = new Map()

export function connectStomp(
  token: string,
  onConnect?: () => void,
  onDisconnect?: () => void,
): void {
  if (client?.connected) {
    onConnect?.()
    return
  }

  client = new Client({
    webSocketFactory: () => new SockJS('/ws') as WebSocket,
    connectHeaders: { Authorization: `Bearer ${token}` },
    reconnectDelay: 5000,
    onConnect: () => onConnect?.(),
    onDisconnect: () => onDisconnect?.(),
  })

  client.activate()
}

export function disconnectStomp(): void {
  subscriptions.forEach((sub) => sub.unsubscribe())
  subscriptions.clear()
  client?.deactivate()
  client = null
}

export function subscribe(destination: string, callback: (body: unknown) => void): void {
  if (!client?.connected) return
  if (subscriptions.has(destination)) return

  const sub = client.subscribe(destination, (frame) => {
    try {
      callback(JSON.parse(frame.body))
    } catch {
      // malformed frame — ignore
    }
  })
  subscriptions.set(destination, sub)
}

export function unsubscribe(destination: string): void {
  subscriptions.get(destination)?.unsubscribe()
  subscriptions.delete(destination)
}

export function isConnected(): boolean {
  return client?.connected ?? false
}
