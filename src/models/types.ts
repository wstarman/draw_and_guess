export type Message = {
  sender: string
  content: string
  isAnswer: boolean
}

export type Player = {
  nickname: string
  score: number
  isDrawer: boolean
  isMe: boolean
}

export enum GameState {
  homepage, // in the homepage
  waitingRoom, // in the waiting room
  selecting, // selecting a word to draw
  drawing, // player are drawing
  waitingOtherSelecting, // other drawer is selecting
  guessing, // other is drawing
  guessed, // player already gussed the word
  revealing, // the answer is revealing
  awarding, // game over, and showing rank and score
}

/**
 * One segment of a drawn line.
 *
 * Every number here is a RATIO (0~1), never pixels, because each
 * player's canvas has a different size:
 *   x    = pixels / canvas width
 *   y    = pixels / canvas height
 *   size = pixels / canvas width
 * The receiver multiplies back by its own canvas size.
 *
 * TODO: confirm this shape with the backend (b9 draw / f6 sendDraw)
 */
export type Stroke = {
  from: { x: number; y: number }
  to: { x: number; y: number }
  color: string
  size: number
  tool: 'pen' | 'eraser'
}
