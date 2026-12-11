import type { DrawPayload } from '@/net/protocol'

// The contract: event name -> payload type
type Events = {
    draw: DrawPayload
}

type Handler<K extends keyof Events> = (payload: Events[K]) => void

const handlers = new Map<string, Set<(payload: any) => void>>()

export const bus = {
    on<K extends keyof Events>(event: K, fn: Handler<K>): void {
        let set = handlers.get(event)
        if (!set) {
            set = new Set()
            handlers.set(event, set)
        }
        set.add(fn)
    },

    off<K extends keyof Events>(event: K, fn: Handler<K>): void {
        handlers.get(event)?.delete(fn)
    },

    emit<K extends keyof Events>(event: K, payload: Events[K]): void {
        handlers.get(event)?.forEach((fn) => fn(payload))
    },
}
