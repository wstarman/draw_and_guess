import { ref, type Ref } from 'vue'
import { type Message, type Player, GameState } from './types'

export class Game {
    static gameState: Ref<GameState> = ref(GameState.homepage) // b3 stateChanged, b10 roundEnd, b11 gameEnd
    static myNickname = ref('')
    static myScore = ref(0)
    static isHoster = ref(false) // b1 roomJoined
    static roomId = ref('') // b1 roomJoined
    static countDown = ref(99) // seconds (updated by transport)
    static hintWord = ref('') // b5 hint
    static answer = ref('') // b10 roundEnd
    static wordChoices: Ref<string[]> = ref([]) // b4 wordChoices (drawer only)
    static messages: Ref<Message[]> = ref([]) // b6 chat, b7 guessCorrect
    static players: Ref<Player[]> = ref([]) // b2 playerList, b8 score, b11 gameEnd
}