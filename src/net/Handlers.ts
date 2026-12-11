import { Game } from "@/models/Game";
import { NetManager } from "./NetManager";
import { bus } from "@/models/bus";
import { parseNickname, type ChatReceivePayload, type DrawPayload, type ErrorPayload, type ErrorCode, type RoomJoinedPayload, type SelectingDrawerState, type SelectingGuesserState, type SelectingState, type StateChangedPayload, type UpdateHintPayload, type UpdatePlayersPayload, type WaitingState } from "./protocol";
import { GameState, type Player } from "@/models/types";

export function registerHandlers(): void {
    NetManager.on("roomJoined", handleRoomJoined);
    NetManager.on("stateChanged", whileInRoom(handleStateChanged));
    NetManager.on("updatePlayers", whileInRoom(handleUpdatePlayers));
    NetManager.on("updateHint", whileInRoom(handleUpdateHint));
    NetManager.on("draw", whileInRoom(handleDraw));
    NetManager.on("chat", whileInRoom(handleChat));
    NetManager.on("error", handleError);
}

// Room updates already in transit can still arrive after leaving.
function whileInRoom<T>(handler: (data: T) => void): (data: T) => void {
    return (data) => {
        if (Game.roomId.value) handler(data);
    };
}

function handleRoomJoined(data: RoomJoinedPayload): void {
    Game.isHoster.value = data.isHost;
    Game.roomId.value = data.roomId;
    applyPlayers(data.players);
    Game.gameState.value = GameState.waitingRoom;
}

// Sync player list and derive "me" (the backend appends "(You)" to my own nickname)
function applyPlayers(players: Player[]): void {
    Game.players.value = players;

    const me = players.find((p) => parseNickname(p.nickname).isSelf);
    if (me) {
        Game.myNickname.value = parseNickname(me.nickname).name;
        Game.myScore.value = me.score;
        Game.isHoster.value = me.isHost; // host may change when someone leaves
    }
}

let countdownTimer: ReturnType<typeof setInterval> | undefined;

export function stopCountdown(): void {
    clearInterval(countdownTimer);
    countdownTimer = undefined;
}

// The server sends the remaining seconds once per state; count down locally until the next one
function startCountdown(seconds: number): void {
    const endAt = Date.now() + seconds * 1000;
    Game.countDown.value = seconds;

    stopCountdown();
    countdownTimer = setInterval(() => {
        const left = Math.ceil((endAt - Date.now()) / 1000);
        Game.countDown.value = Math.max(0, left);
        if (left <= 0) stopCountdown();
    }, 250);
}

function handleStateChanged(data: StateChangedPayload): void {
    // Fields shared by every state
    startCountdown(data.timer.remainingSec);
    Game.round.value = data.round;
    Game.hintWord.value = data.hint;
    applyPlayers(data.players);
    console.log("AAA");
    switch (data.state) {
        case "waiting":
            Game.isDrawer.value = false;
            Game.gameState.value = GameState.waitingRoom;
            break;

        case "selecting":

            Game.answer.value = "";
            Game.isDrawer.value = data.isDrawer;
            if (data.isDrawer) {
                Game.wordChoices.value = data.wordChoices.map((c) => c.word);
                Game.gameState.value = GameState.selecting;
            } else {
                Game.drawerNickname.value = data.drawerNickname;
                Game.gameState.value = GameState.waitingOtherSelecting
            }
            break;

        case "drawing":
            Game.isDrawer.value = data.isDrawer;
            // The drawer's hint is the full word, even when the server picked it automatically
            if (data.isDrawer) Game.answer.value = data.hint;
            Game.gameState.value = data.isDrawer ? GameState.drawing : GameState.guessing;
            break;

        case "settling":
            Game.scoreDeltas.value = data.scores;
            Game.gameState.value = GameState.revealing; // drawer's canvas closes with the state change
            break;

        case "awarding":
            Game.ranking.value = data.ranking;
            Game.gameState.value = GameState.awarding;
            break;
    }
}

function handleUpdatePlayers(data: UpdatePlayersPayload): void {
    applyPlayers(data.players);
    const me = data.players.find((p) => parseNickname(p.nickname).isSelf);
    if (me?.hasGuessed && Game.gameState.value === GameState.guessing) {
        Game.gameState.value = GameState.guessed;
    }
}

function handleUpdateHint(data: UpdateHintPayload): void {
    Game.hintWord.value = data.hint;
}

function handleDraw(data: DrawPayload): void {
    bus.emit("draw", data);
}

function handleChat(data: ChatReceivePayload): void {
    // The answer is announced as a game message, e.g. "answer:apple"
    if (data.kind === "game" && data.text.startsWith("answer:")) {
        Game.answer.value = data.text.slice("answer:".length);
        return;
    }
    Game.messages.value.push(data);
}

const errorText: Record<ErrorCode, string> = {
    INVALID_ROOM_ID: "The room id must be 4 digits.",
    ROOM_NOT_FOUND: "This room does not exist.",
    ROOM_FULL: "This room is full (10 players).",
    GAME_STARTED: "The game has already started.",
    NICKNAME_INVALID: "The nickname must be 1 to 12 characters.",
    NOT_HOST: "Only the host can start the game.",
    NOT_ENOUGH_PLAYERS: "At least 2 players are needed to start.",
    ROOMS_EXHAUSTED: "No rooms are available right now. Please try again later.",
    INVALID_PACKET: "Something went wrong while sending. Please try again.",
    INVALID_ACTION: "You can't do that right now.",
};


function handleError(data: ErrorPayload): void {
    console.error("[server error]", data.code, data.message);
    // These mean the frontend sent something wrong or too late; the player can't fix them
    if (data.code === "INVALID_PACKET" || data.code === "INVALID_ACTION") return;
    alert(data.message ?? errorText[data.code]);
}
