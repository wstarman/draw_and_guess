<script setup lang="ts">
import { Game } from '@/models/Game'
import { GameState } from '@/models/types'
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

/**
 * Used to show the drawer's drawing in real time.
 */

// Payload structure matching the API spec
export interface DrawPayload {
    type: 'stroke' | 'clear' | 'fill'
    tool?: 'pen' | 'eraser'
    color?: string
    size?: number
    points?: { x: number; y: number }[]
    point?: { x: number; y: number } // Optional for bucket fill
}

// Ref HTML tags
const canvasEl = ref<HTMLCanvasElement | null>(null)
const boardEl = ref<HTMLElement | null>(null)
let ctx: CanvasRenderingContext2D | null = null
let resizeObserver: ResizeObserver | null = null

// Set up canvas size and preserve existing drawing on resize
function setupCanvasSize() {
    const canvas = canvasEl.value
    const board = boardEl.value
    if (!canvas || !board) return

    const tempCanvas = document.createElement('canvas')
    if (canvas.width > 0 && canvas.height > 0) {
        tempCanvas.width = canvas.width
        tempCanvas.height = canvas.height
        tempCanvas.getContext('2d')?.drawImage(canvas, 0, 0)
    }

    canvas.width = board.clientWidth
    canvas.height = board.clientHeight

    ctx = canvas.getContext('2d')
    if (ctx) {
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'

        if (tempCanvas.width > 0) {
            ctx.drawImage(tempCanvas, 0, 0)
        }
    }
}

// Main handler to render incoming draw events from the server
function handleIncomingDraw(payload: DrawPayload) {
    const canvas = canvasEl.value
    if (!canvas || !ctx) return

    // 1. Clear board command
    if (payload.type === 'clear') {
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        return
    }

    // 2. Bucket fill command (if supported by backend later)
    if (payload.type === 'fill' && payload.point && payload.color) {
        const px = payload.point.x * canvas.width
        const py = payload.point.y * canvas.height
        floodFill(px, py, payload.color)
        return
    }

    // 3. Pen or Eraser stroke command
    if (payload.type === 'stroke' && payload.points && payload.points.length > 0) {
        if (payload.tool === 'eraser') {
            ctx.globalCompositeOperation = 'destination-out'
            ctx.lineWidth = (payload.size ?? 5) * 3
        } else {
            ctx.globalCompositeOperation = 'source-over'
            ctx.strokeStyle = payload.color ?? '#2d2a5e'
            ctx.lineWidth = payload.size ?? 5
        }

        ctx.beginPath()
        const first = payload.points[0]!
        ctx.moveTo(first.x * canvas.width, first.y * canvas.height)

        if (payload.points.length === 1) {
            ctx.lineTo(first.x * canvas.width + 0.1, first.y * canvas.height)
        } else {
            for (let i = 1; i < payload.points.length; i++) {
                const pt = payload.points[i]!
                ctx.lineTo(pt.x * canvas.width, pt.y * canvas.height)
            }
        }
        ctx.stroke()
    }
}

// Helper: Convert Hex color to [R, G, B, A]
function hexToRgba(hex: string): [number, number, number, number] {
    const cleanHex = hex.replace('#', '')
    const r = parseInt(cleanHex.substring(0, 2), 16)
    const g = parseInt(cleanHex.substring(2, 4), 16)
    const b = parseInt(cleanHex.substring(4, 6), 16)
    return [r, g, b, 255]
}

// Flood fill for bucket tool
function floodFill(startX: number, startY: number, fillColorHex: string) {
    const canvas = canvasEl.value
    if (!canvas || !ctx) return

    const width = canvas.width
    const height = canvas.height
    const x = Math.floor(startX)
    const y = Math.floor(startY)

    if (x < 0 || x >= width || y < 0 || y >= height) return

    const imageData = ctx.getImageData(0, 0, width, height)
    const data = imageData.data
    const [fillR, fillG, fillB, fillA] = hexToRgba(fillColorHex)

    const startPos = (y * width + x) * 4
    const startR = data[startPos]
    const startG = data[startPos + 1]
    const startB = data[startPos + 2]
    const startA = data[startPos + 3]

    if (startR === fillR && startG === fillG && startB === fillB && startA === fillA) return

    const queue: [number, number][] = [[x, y]]
    const visited = new Uint8Array(width * height)
    const tolerance = 32

    function isMatch(pos: number) {
        return (
            Math.abs(data[pos]! - startR!) <= tolerance &&
            Math.abs(data[pos + 1]! - startG!) <= tolerance &&
            Math.abs(data[pos + 2]! - startB!) <= tolerance &&
            Math.abs(data[pos + 3]! - startA!) <= tolerance
        )
    }

    while (queue.length > 0) {
        const [cx, cy] = queue.shift()!
        const idx = cy * width + cx
        if (visited[idx]) continue

        const pos = idx * 4
        if (!isMatch(pos)) continue

        visited[idx] = 1
        data[pos] = fillR
        data[pos + 1] = fillG
        data[pos + 2] = fillB
        data[pos + 3] = fillA

        if (cx > 0) queue.push([cx - 1, cy])
        if (cx < width - 1) queue.push([cx + 1, cy])
        if (cy > 0) queue.push([cx, cy - 1])
        if (cy < height - 1) queue.push([cx, cy + 1])
    }
    ctx.putImageData(imageData, 0, 0)
}

// Re-initialize canvas whenever entering guessing state
watch(
    () => Game.gameState.value,
    async (newState) => {
        if (newState === GameState.guessing) {
            await nextTick()
            setupCanvasSize()
            resizeObserver?.disconnect()
            if (boardEl.value) {
                resizeObserver = new ResizeObserver(() => setupCanvasSize())
                resizeObserver.observe(boardEl.value)
            }
        }
    },
    { immediate: true },
)

onMounted(() => {
    setupCanvasSize()
    resizeObserver = new ResizeObserver(() => setupCanvasSize())
    if (boardEl.value) resizeObserver.observe(boardEl.value)

    // TODO: Connect to Game.ts or transport listener when your teammate adds the incoming draw stream
    // Example:
    // Game.onDrawReceived = handleIncomingDraw
})

onBeforeUnmount(() => {
    resizeObserver?.disconnect()
})

// Expose handleIncomingDraw so parent components or Game.ts can call it directly if needed
defineExpose({ handleIncomingDraw })
</script>

<template>
    <!-- guessing: show the real-time drawing from the drawer -->
    <div v-if="Game.gameState.value === GameState.guessing" class="board" ref="boardEl">
        <canvas ref="canvasEl"></canvas>
    </div>

    <!-- guessed: already guessed correctly, waiting for the others -->
    <div v-else class="board center">
        <div class="big-emoji">🎉</div>
        <h1 class="ok">Correct!</h1>
        <div class="code sm">{{ Game.answer.value }}</div>
        <p>Waiting for the others to guess…</p>
    </div>
</template>

<style scoped>
.board {
    position: relative;
}

canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
    pointer-events: none;
}
</style>
