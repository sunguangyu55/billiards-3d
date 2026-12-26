import {computer} from './aim.ts'
import type {Game} from './game.ts'
self.onmessage=(e:MessageEvent<Game>)=>self.postMessage(computer(e.data))
