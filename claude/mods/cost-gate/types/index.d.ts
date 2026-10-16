export type Gate = 'deep-research' | 'workflow'
export type Prompt = { turn: number; text: string }
export type Held = Partial<Record<Gate, number>>

declare module 'claude-code' {
  interface PluginState {
    'cost-gate': { prompt: Prompt; held: Held }
  }
}
