export type Prompt = { turn: number; text: string }
export type Held = { turn?: number }

declare module 'claude-code' {
  interface PluginState {
    'cost-gate': { prompt: Prompt; held: Held }
  }
}
