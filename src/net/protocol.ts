/**
 * Frontend protocol types for the draw & guess game.
 * Must stay in sync with backend src/protocol/types.ts.
 * Items marked (proposed) in the API doc are not finalized yet.
 */

// ───────────────────────── Common types ─────────────────────────

export type ServerGameState =
    | "waiting"
    | "selecting"
    | "drawing"
    | "settling" // currently "revealing" on the frontend (rename suggested)
    | "awarding";

/** (proposed) Final values are defined by the backend protocol/types.ts. */
export type ErrorCode =
    | "INVALID_ROOM_ID"
    | "ROOM_NOT_FOUND"
    | "ROOM_FULL"
    | "GAME_STARTED"
    | "NICKNAME_INVALID"
    | "NOT_HOST"
    | "NOT_ENOUGH_PLAYERS"
    | "ROOMS_EXHAUSTED"
    | "INVALID_PACKET"
    | "INVALID_ACTION";
/** (proposed) Client counts down locally; sent with every stateChanged. */
export interface TimerInfo {
    remainingSec: number;
}

/**
 * No player id exists. The backend appends "(You)" to the receiver's own
 * nickname (e.g. "小明(You)"), so the frontend never needs to match by name.
 */
export interface Player {
    nickname: string; // max 12 chars, duplicates allowed
    isHost: boolean;
    isDrawer: boolean;
    hasGuessed: boolean;
    score: number;
    /** Starts at 1; ties share a rank. `players` is NOT sorted by rank. */
    rank: number;
}

/** (proposed) */
export interface WordChoice {
    index: number; // starts at 1
    word: string;
}

// ───────────────────────── Drawing ─────────────────────────

/** Normalized 0..1 coordinates; multiply by the local canvas size. */
export interface Point {
    x: number;
    y: number;
}

export type StrokeTool = "pen" | "eraser";

export interface StrokePayload {
    type: "stroke";
    /** Eraser is drawn with destination-out, NOT as a white line. */
    tool: StrokeTool;
    color: string;
    size: number;
    points: Point[]; // batch points (e.g. every ~50ms), not one per packet
}

export interface FillPayload {
    type: "fill";
    color: string;
    point: Point; // where the bucket was clicked (0..1)
}

export interface ClearPayload {
    type: "clear";
}

/** Used in both directions (client → server and server → client). */
export type DrawPayload = StrokePayload | FillPayload | ClearPayload;

// ───────────────────────── Client → Server payloads ─────────────────────────

export interface CreateRoomPayload {
    nickname: string; // max 12 chars
}

export interface JoinRoomPayload {
    nickname: string; // max 12 chars
    roomId: string; // 4 digits, e.g. "0042"
}

/** startGame has no payload. */
export type StartGamePayload = undefined;

export interface SelectWordPayload {
    /** Index taken from the selecting packet's wordChoices. */
    index: number;
}

export interface ChatSendPayload {
    text: string;
}

// ───────────────────────── Server → Client payloads ─────────────────────────

export interface RoomJoinedPayload {
    roomId: string;
    isHost: boolean;
    players: Player[];
}

export interface ErrorPayload {
    code: ErrorCode;
    message?: string;
}

export interface UpdatePlayersPayload {
    /** Always the full list; overwrite local state. */
    players: Player[];
}

export interface UpdateHintPayload {
    hint: string;
}

export type ChatKind = "room" | "game" | "player";

export interface ChatReceivePayload {
    kind: ChatKind;
    /** Only present when kind === "player". */
    from?: string;
    text: string;
}

// ───────────────────────── stateChanged ─────────────────────────

/** Fields shared by every stateChanged packet. */
interface StateBase {
    state: ServerGameState;
    timer: TimerInfo; // always present
    round: number;
    hint: string;
    players: Player[]; // full list
}

export interface WaitingState extends StateBase {
    state: "waiting";
}

/** Sent only to the drawer. */
export interface SelectingDrawerState extends StateBase {
    state: "selecting";
    isDrawer: true;
    wordChoices: WordChoice[];
}

/** Sent to everyone except the drawer. */
export interface SelectingGuesserState extends StateBase {
    state: "selecting";
    isDrawer: false;
    drawerNickname: string;
}

export interface DrawingDrawerState extends StateBase {
    state: "drawing";
    isDrawer: true;
    canvas: "open";
}

export interface DrawingGuesserState extends StateBase {
    state: "drawing";
    isDrawer: false;
}

export interface ScoreDelta {
    nickname: string;
    delta: number;
}

export interface SettlingState extends StateBase {
    state: "settling";
    scores: ScoreDelta[];
    /** Only sent to the drawer. */
    canvas?: "close";
}

export interface RankingEntry {
    rank: number; // ties share a rank; next rank skips (1, 1, 3) — to be confirmed
    nickname: string;
    score: number;
}

export interface AwardingState extends StateBase {
    state: "awarding";
    /** Sorted by rank. */
    ranking: RankingEntry[];
}

export type SelectingState = SelectingDrawerState | SelectingGuesserState;
export type DrawingState = DrawingDrawerState | DrawingGuesserState;

/** Discriminated union: narrow with `switch (payload.state)`. */
export type StateChangedPayload =
    | WaitingState
    | SelectingState
    | DrawingState
    | SettlingState
    | AwardingState;

// ───────────────────────── Event maps ─────────────────────────

export interface ClientToServerEvents {
    createRoom: CreateRoomPayload;
    joinRoom: JoinRoomPayload;
    disconnect: undefined;
    startGame: StartGamePayload;
    selectWord: SelectWordPayload;
    draw: DrawPayload;
    chat: ChatSendPayload;
}

export interface ServerToClientEvents {
    roomJoined: RoomJoinedPayload;
    error: ErrorPayload;
    stateChanged: StateChangedPayload;
    updatePlayers: UpdatePlayersPayload;
    updateHint: UpdateHintPayload;
    draw: DrawPayload; // forwarded to everyone except the drawer
    chat: ChatReceivePayload;
}

export type ClientEventName = keyof ClientToServerEvents;
export type ServerEventName = keyof ServerToClientEvents;

// ───────────────────────── Helpers ─────────────────────────

export const MAX_NICKNAME_LENGTH = 12;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 10;
export const TOTAL_ROUNDS = 2;

/** The backend appends this suffix to the receiver's own nickname. */
const SELF_SUFFIX = "(You)";

/** Returns display info for a nickname received from the server. */
export function parseNickname(raw: string): { name: string; isSelf: boolean } {
    return raw.endsWith(SELF_SUFFIX)
        ? { name: raw.slice(0, -SELF_SUFFIX.length), isSelf: true }
        : { name: raw, isSelf: false };
}
