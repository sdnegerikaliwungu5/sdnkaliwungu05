import { solve, type SolveInput } from './solve'

self.onmessage = (e: MessageEvent<SolveInput>) => self.postMessage(solve(e.data))
