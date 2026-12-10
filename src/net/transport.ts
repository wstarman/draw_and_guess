import type { GameTransport } from '@/models/GameTransport'
import { SocketTransport } from './SocketTransport'

export const transport: GameTransport = new SocketTransport()
