import { EventManager } from "./EventManager";
import type {
    ClientToServerEvents,
    ServerToClientEvents,
} from "./protocol";

/** Events whose payload is `undefined` can be sent without a data argument. */
type SendArgs<K extends keyof ClientToServerEvents> =
    ClientToServerEvents[K] extends undefined
    ? [event: K]
    : [event: K, data: ClientToServerEvents[K]];

export class NetManager {
    static socket = new WebSocket("ws://localhost:8765");
    static events = new EventManager();

    static {
        NetManager.socket.onopen = () => {
            console.log("WebSocket connected");
        };

        NetManager.socket.onmessage = (event: MessageEvent) => {
            try {
                // Envelope: { event, data }
                const message = JSON.parse(event.data);
                console.log("Received:", message);
                NetManager.events.emit(message.event, message.data);
            } catch (error) {
                console.error("Invalid WebSocket message:", error);
            }
        };

        NetManager.socket.onerror = (event: Event) => {
            console.error("WebSocket error:", event);
        };

        NetManager.socket.onclose = () => {
            console.log("WebSocket disconnected");
        };
    }

    static async send<K extends keyof ClientToServerEvents>(
        ...args: SendArgs<K>
    ): Promise<void> {
        const [event, data] = args as [K, ClientToServerEvents[K]?];
        await NetManager.waitForConnection();
        console.log("Send:", event, data);
        NetManager.socket.send(JSON.stringify({ event, data }));
    }

    static on<K extends keyof ServerToClientEvents>(
        event: K,
        callback: (data: ServerToClientEvents[K]) => void
    ): void {
        NetManager.events.on<ServerToClientEvents[K]>(event, callback);
    }

    static off<K extends keyof ServerToClientEvents>(
        event: K,
        callback: (data: ServerToClientEvents[K]) => void
    ): void {
        NetManager.events.off(event, callback);
    }

    private static async waitForConnection(): Promise<void> {
        const socket = NetManager.socket;

        if (!socket) {
            throw new Error("WebSocket not initialized");
        }

        if (socket.readyState === WebSocket.OPEN) {
            return;
        }

        if (socket.readyState === WebSocket.CLOSED ||
            socket.readyState === WebSocket.CLOSING) {
            throw new Error("WebSocket is closed");
        }

        await new Promise<void>((resolve, reject) => {
            socket.addEventListener("open", () => resolve(), { once: true });
            socket.addEventListener("error", () => {
                reject(new Error("WebSocket connection failed"));
            }, { once: true });
            socket.addEventListener("close", () => {
                reject(new Error("WebSocket closed before connection"));
            }, { once: true });
        });
    }
}

/* Usage example:
 *
 * NetManager.send("joinRoom", { nickname: "小明", roomId: "0042" });
 * NetManager.send("startGame");
 *
 * NetManager.on("stateChanged", (p) => {
 *     switch (p.state) {
 *         case "selecting":
 *             if (p.isDrawer) showWordChoices(p.wordChoices);
 *             else showWaiting(p.drawerNickname);
 *             break;
 *         case "awarding":
 *             showRanking(p.ranking);
 *             break;
 *     }
 * });
 */