<script setup lang="ts">
import Icon from '@/components/Icon.vue'
import { NetManager } from '@/net/NetManager'
import { onBeforeUnmount, onMounted, ref } from 'vue'
// TODO: Import transport instance once your teammate exposes it (e.g. from Game.ts or a composable)
// import { transport } from '@/models/Game'

// Brush colors and brush sizes
const colors = ['#2d2a5e', '#ff5b5b', '#ffcd57', '#3cc98f', '#4a90ff', '#a47bf0']
const sizes = [5, 10, 18]

// Ref HTML tags
const canvasEl = ref<HTMLCanvasElement | null>(null)
const boardEl = ref<HTMLElement | null>(null)

// Status of tools
const currentTool = ref<'pen' | 'eraser' | 'bucket'>('pen')
const currentColor = ref(colors[0])
const sizeIndex = ref(0)

// Control brush and drawing
let ctx: CanvasRenderingContext2D | null = null
let isDrawing = false

// Batching buffer for network transmission (every 50ms per API spec)
interface NormalizedPoint {
    x: number
    y: number
}
let pointBuffer: NormalizedPoint[] = []
let flushTimer: ReturnType<typeof setInterval> | null = null

// Convert pixel coordinates to 0..1 normalized ratio
function toNormalizedPoint(x: number, y: number): NormalizedPoint {
    const canvas = canvasEl.value!
    return {
        x: Number((x / canvas.width).toFixed(4)),
        y: Number((y / canvas.height).toFixed(4)),
    }
}

// Flush buffered points to backend via GameTransport
function flushPoints() {
    if (pointBuffer.length === 0 || currentTool.value === 'bucket') return

    const payload = {
        type: 'stroke' as const,
        tool: currentTool.value, // 'pen' | 'eraser'
        color: currentColor.value ?? '#2d2a5e',
        size: sizes[sizeIndex.value] ?? 5,
        points: [...pointBuffer],
    }

    pointBuffer = [] // Clear buffer after packaging

    // TODO: Uncomment when GameTransport instance is ready
    // transport.sendDraw(payload)
    NetManager.send("draw", payload);
}

// Set up canvas
function setupCanvasSize() {
    const canvas = canvasEl.value
    const board = boardEl.value
    if (!canvas || !board) return

    // Save current drawing to a temporary canvas before resizing
    const tempCanvas = document.createElement('canvas')
    if (canvas.width > 0 && canvas.height > 0) {
        tempCanvas.width = canvas.width
        tempCanvas.height = canvas.height
        tempCanvas.getContext('2d')?.drawImage(canvas, 0, 0)
    }

    // Set size of canvas = size of board
    canvas.width = board.clientWidth
    canvas.height = board.clientHeight

    // Initialize 2D context and restore saved drawing
    ctx = canvas.getContext('2d')
    if (ctx) {
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'

        if (tempCanvas.width > 0) {
            ctx.drawImage(tempCanvas, 0, 0)
        }
    }
}

// Convert screen pointer coordinates to canvas-relative (x, y)
function getCoordinates(e: PointerEvent): [number, number] {
    const rect = canvasEl.value!.getBoundingClientRect()
    return [e.clientX - rect.left, e.clientY - rect.top]
}

// Update brush color, size, and composite mode based on active tool
function updateBrushStyle() {
    if (!ctx) return
    if (currentTool.value === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out'
        ctx.lineWidth = (sizes[sizeIndex.value] ?? 5) * 3
    } else {
        ctx.globalCompositeOperation = 'source-over'
        ctx.strokeStyle = currentColor.value ?? '#000000'
        ctx.lineWidth = sizes[sizeIndex.value] ?? 5
    }
}

// Pointer down: start drawing
function startDraw(e: PointerEvent) {
    if (!ctx || !canvasEl.value) return
    const [x, y] = getCoordinates(e)

    // If the paint bucket tool is selected, apply color immediately and exit
    if (currentTool.value === 'bucket') {
        floodFill(x, y, currentColor.value ?? '#2d2a5e')
        // TODO: Send 'fill' command if added to API spec later
        // transport.sendDraw({ type: 'fill', color: currentColor.value, point: toNormalizedPoint(x, y) })
        return
    }

    isDrawing = true
    canvasEl.value.setPointerCapture(e.pointerId)

    updateBrushStyle()
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + 0.1, y) // Draw a small dot on single click/tap
    ctx.stroke()

    // Push starting points into buffer
    pointBuffer.push(toNormalizedPoint(x, y), toNormalizedPoint(x + 0.1, y))
}

// Pointer move: draw stroke
function draw(e: PointerEvent) {
    if (!isDrawing || !ctx || !canvasEl.value) return
    const [x, y] = getCoordinates(e)
    updateBrushStyle()
    ctx.lineTo(x, y)
    ctx.stroke()

    // Push coordinate into buffer (sent automatically every 50ms)
    pointBuffer.push(toNormalizedPoint(x, y))
}

// Pointer up: stop drawing
function stopDraw() {
    if (!isDrawing) return
    isDrawing = false
    flushPoints() // Send any remaining points immediately when lifting pointer
}

// Toolbar button handlers
function selectColor(color: string) {
    currentColor.value = color
    if (currentTool.value === 'eraser') {
        currentTool.value = 'pen'
    }
}

function changeSize() {
    sizeIndex.value = (sizeIndex.value + 1) % sizes.length
}

function clearBoard() {
    const canvas = canvasEl.value
    if (!canvas || !ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    // Send clear command per API spec
    // TODO: Uncomment when GameTransport instance is ready
    // transport.sendDraw({ type: 'clear' })
    console.log('[sendDraw]', { type: 'clear' })
}

// Convert a Hex color code into numerical [R, G, B, A] values
function hexToRgba(hex: string): [number, number, number, number] {
    const cleanHex = hex.replace('#', '')
    const r = parseInt(cleanHex.substring(0, 2), 16)
    const g = parseInt(cleanHex.substring(2, 4), 16)
    const b = parseInt(cleanHex.substring(4, 6), 16)
    return [r, g, b, 255]
}

// Flood fill for bucket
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

let resizeObserver: ResizeObserver | null = null

onMounted(() => {
    setupCanvasSize()
    resizeObserver = new ResizeObserver(() => setupCanvasSize())
    if (boardEl.value) resizeObserver.observe(boardEl.value)

    // Start 50ms flush interval for stroke batching
    flushTimer = setInterval(flushPoints, 50)
})

onBeforeUnmount(() => {
    resizeObserver?.disconnect()
    if (flushTimer) clearInterval(flushTimer)
})
</script>

<template>
    <div class="pad">
        <div class="board" ref="boardEl">
            <canvas ref="canvasEl" @pointerdown="startDraw" @pointermove="draw" @pointerup="stopDraw"
                @pointercancel="stopDraw"></canvas>
        </div>

        <div class="toolwrap">
            <div class="tools">
                <button class="tool" :class="{ on: currentTool === 'pen' }" @click="currentTool = 'pen'" title="Pen">
                    <Icon name="pen" />
                </button>
                <button class="tool" :class="{ on: currentTool === 'eraser' }" @click="currentTool = 'eraser'"
                    title="Eraser">
                    <Icon name="eraser" />
                </button>
                <button class="tool" :class="{ on: currentTool === 'bucket' }" @click="currentTool = 'bucket'"
                    title="bucket">
                    <Icon name="bucket" />
                </button>

                <button class="tool" @click="changeSize" :title="'Brush size: ' + sizes[sizeIndex]">
                    <span class="dot"
                        :style="{ width: 6 + sizeIndex * 4 + 'px', height: 6 + sizeIndex * 4 + 'px' }"></span>
                </button>

                <span class="sep"></span>

                <button v-for="c in colors" :key="c" class="sw"
                    :class="{ on: currentColor === c && currentTool === 'pen' }" :style="{ background: c }"
                    @click="selectColor(c)" :aria-label="'Color ' + c"></button>

                <span class="sep"></span>

                <button class="tool" @click="clearBoard" title="Clear">
                    <Icon name="trash" />
                </button>
            </div>
        </div>
    </div>
</template>

<style scoped>
.pad {
    display: flex;
    flex-direction: column;
    min-height: 0;
}

canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
    touch-action: none;
    cursor: crosshair;
}

.toolwrap {
    display: flex;
    justify-content: center;
    padding-top: 12px;
}

.tools {
    display: flex;
    align-items: center;
    gap: 6px;
    background: #fff;
    border-radius: 999px;
    padding: 8px 12px;
    flex-wrap: wrap;
    justify-content: center;
    box-shadow: 0 6px 20px rgba(110, 100, 200, 0.15);
}

.tool {
    width: 44px;
    height: 44px;
    border-radius: 50%;
    display: grid;
    place-items: center;
}

.tool :deep(svg) {
    stroke: var(--ink);
}

.tool.on {
    background: #cfe3ff;
}

.tool.on :deep(svg) {
    stroke: #2a6bd8;
}

.dot {
    background: var(--ink);
    border-radius: 50%;
    display: block;
}

.sw {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    border: 3px solid #fff;
    box-shadow: 0 0 0 1px rgba(45, 42, 94, 0.12);
}

.sw.on {
    width: 37px;
    height: 37px;
}

.sep {
    width: 2px;
    height: 28px;
    background: var(--line);
    margin: 0 6px;
}
</style>
