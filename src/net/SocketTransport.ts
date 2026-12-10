import type { GameTransport } from '@/models/GameTransport'
import type { DrawAction } from '@/models/types'
import { NetManager } from './NetManager'

function logError(err: unknown): void {
  console.error('[SocketTransport] failed to send:', err)
}

export class SocketTransport implements GameTransport {
  createRoom(nickname: string): void {
    NetManager.send('createRoom', { nickname }).catch(logError)
  }

  joinRoom(nickname: string, roomId: string): void {
    NetManager.send('joinRoom', { nickname, roomId }).catch(logError)
  }

  startGame(): void {
    NetManager.send('startGame').catch(logError)
  }

  selectWord(index: number): void {
    NetManager.send('selectWord', { index }).catch(logError)
  }

  sendChat(content: string): void {
    NetManager.send('chat', { text: content }).catch(logError)
  }

  sendDraw(action: DrawAction): void {
    NetManager.send('draw', action).catch(logError)
  }
}