import { NetManager } from "./NetManager";
import type { ChatReceivePayload, DrawPayload, ErrorPayload, RoomJoinedPayload, StateChangedPayload, UpdateHintPayload, UpdatePlayersPayload } from "./protocol";

export function registerHandlers(): void {
    NetManager.on("Hello, Too!", (data) => { console.log(data) });
    NetManager.on("roomJoined", (data: RoomJoinedPayload) => { });
    NetManager.on("stateChanged", (data: StateChangedPayload) => { });
    NetManager.on("updatePlayers", (data: UpdatePlayersPayload) => { });
    NetManager.on("updateHint", (data: UpdateHintPayload) => { });
    NetManager.on("draw", (data: DrawPayload) => { });
    NetManager.on("chat", (data: ChatReceivePayload) => { });
    NetManager.on("error", (data: ErrorPayload) => { });
}