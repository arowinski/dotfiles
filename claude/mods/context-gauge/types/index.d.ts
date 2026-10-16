export type Percent = number | null
export type Effort = string | number | null
export type Item = string | null

declare module 'claude-code' {
  interface PluginState {
    'context-gauge': { percent: Percent; effort: Effort; item: Item }
  }
}
