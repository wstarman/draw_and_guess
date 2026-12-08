import { NetManager } from "./NetManager";

export function registerHandlers(): void {
    NetManager.on("Hello, Too!", (data) => { console.log(data) });
}