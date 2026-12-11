import { ref, type Ref } from 'vue'
import { type Message, type Player, GameState } from './types'
import type { RankingEntry, ScoreDelta } from '@/net/protocol'

export class Game {
    static gameState: Ref<GameState> = ref(GameState.homepage) // b3 stateChanged, b10 roundEnd, b11 gameEnd
    static myNickname = ref('')
    static myScore = ref(0)
    static isHoster = ref(false) // b1 roomJoined
    static roomId = ref('') // b1 roomJoined
    static countDown = ref(0)  // seconds, counted down locally by startCountdown in Handlers.ts
    static hintWord = ref('The_placeholder_hint') // b5 hint
    static answer = ref('The_placeholder_answer') // b10 roundEnd
    static wordChoices: Ref<string[]> = ref(['1', '2', '3']) // b4 wordChoices (drawer only)
    static messages: Ref<Message[]> = ref([]) // b6 chat, b7 guessCorrect
    static players: Ref<Player[]> = ref([]) // b2 playerList, b8 score, b11 gameEnd

    static round = ref(1)                    // current round (1 or 2)
    static isDrawer = ref(false)                         // true when I am the current drawer
    static drawerNickname = ref('The_placeholder_drawer')                      // shown to guessers while selecting
    static scoreDeltas: Ref<ScoreDelta[]> = ref([])      // settling score table, not used now
    static ranking: Ref<RankingEntry[]> = ref([])        // awarding ranking, not used now

    static resetRoom(): void {
        Game.roomId.value = ''
        Game.isHoster.value = false
        Game.myScore.value = 0
        Game.countDown.value = 0
        Game.hintWord.value = ''
        Game.answer.value = ''
        Game.wordChoices.value = []
        Game.messages.value = []
        Game.players.value = []
        Game.round.value = 1
        Game.isDrawer.value = false
        Game.drawerNickname.value = ''
        Game.scoreDeltas.value = []
        Game.ranking.value = []
        Game.gameState.value = GameState.homepage
    }
}
