export type MessageKind = 'room' | 'game' | 'player'

export type Message = {
  from?: string
  text: string
  kind: MessageKind
}

export type Player = {
  nickname: string
  score: number
  isDrawer: boolean
  isHost: boolean
  hasGuessed: boolean
  rank: number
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
 * A normalized coordinate (0~1) relative to the canvas dimensions.
 */
export type Point = {
  x: number
  y: number
}

/**
 * A complete drawn stroke made of consecutive points.
 *
 * Every number here is a RATIO (0~1), never pixels, because each
 * player's canvas has a different size:
 *   x    = pixels / canvas width
 *   y    = pixels / canvas height
 *   size = pixels / canvas width
 * The receiver multiplies back by its own canvas size.
 */
export type Stroke = {
  tool: 'pen' | 'eraser'
  color: string
  size: number
  points: Point[]
}

export type DrawAction = ({ type: 'stroke' } & Stroke) | { type: 'clear' }

export type WordChoice = {
  index: number
  word: string
}

export type TimerInfo = {
  remainingSec: number
}
