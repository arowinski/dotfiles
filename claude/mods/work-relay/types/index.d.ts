// When the idle compaction fires, in $.clock.now() milliseconds; null while no timer runs.
export type CompactAt = number | null

declare module 'claude-code' {
  interface PluginState {
    'work-relay': { compactAt: CompactAt }
  }
}
