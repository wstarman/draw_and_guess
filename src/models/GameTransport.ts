import type { DrawAction } from './types'

/**
 * Everything the UI can send TO the server.
 *
 * All methods return void on purpose: the server's reply does not come
 * back from the call, it arrives separately as a broadcast message
 * (b1~b11) that updates Game. Send and receive are two separate pipes.
 *
 * The UI only ever talks to this interface, never to a socket directly.
 * Swapping FakeTransport for the real socket is a one-line change.
 */
export interface GameTransport {
    /** f1 */
    createRoom(nickname: string): void

    /** f2 */
    joinRoom(nickname: string, roomId: string): void

    /** f3 — host only. The server knows which room from the connection. */
    startGame(): void

    /** f4 — drawer only, picks one of the 3 choices from b4 */
    selectWord(index: number): void

    /** f5 — a chat line or a guess; the server decides if it is correct */
    sendChat(content: string): void

    /** f6 — one line segment, sent continuously while drawing */
    sendDraw(action: DrawAction): void
}
