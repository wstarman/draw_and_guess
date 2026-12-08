import { EventManager } from "./EventManager";

export class NetManager {
    static socket = new WebSocket("ws://localhost:8765");
    static events = new EventManager();

    static {
        NetManager.socket.onopen = () => {
            console.log("WebSocket connected");
        };

        NetManager.socket.onmessage = (event: MessageEvent) => {
            try {
                const message = JSON.parse(event.data);
                console.log("Received:", event);
                this.events.emit(message.event, message.data);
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

    static async send(event: string, data: any,): Promise<void> {
        await NetManager.waitForConnection();
        console.log("Send:", event, data);
        this.socket.send(JSON.stringify(
            {
                event,
                data
            }
        ));
    }

    static on<T = any>(event: string, callback: (data: T) => void) {
        this.events.on(event, callback);
    }

    static off(event: string, callback: (data: any) => void) {
        this.events.off(event, callback);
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

