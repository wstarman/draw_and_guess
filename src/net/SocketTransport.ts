import type { GameTransport } from '@/models/GameTransport'
import type { DrawAction } from '@/models/types'
import { NetManager } from './NetManager'

export class SocketTransport implements GameTransport {
  private send(event: string, data: unknown): void {
    NetManager.send(event, data).catch((err) => {
      console.error(`[SocketTransport] failed to send ${event}:`, err)
    })
  }

  createRoom(nickname: string): void {
    this.send('createRoom', { nickname })
  }

  joinRoom(nickname: string, roomId: string): void {
    this.send('joinRoom', { nickname, roomId })
  }

  startGame(): void {
    this.send('startGame', {})
  }

  selectWord(index: number): void {
    this.send('selectWord', { index })
  }

  sendChat(content: string): void {
    this.send('chat', { text: content })
  }

  sendDraw(action: DrawAction): void {
    this.send('draw', action)
  }
}
