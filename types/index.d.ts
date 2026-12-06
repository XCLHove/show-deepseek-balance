export type BalanceLine = string | null

declare module 'claude-code' {
  interface PluginState {
    'show-deepseek-balance': { line: BalanceLine }
  }
}
