import type { Register } from 'claude-code'

export const register: Register = (on) => {
  on('tool.describe', { tool: 'Workflow' }, async ($, e, next) => ({ ...(await next(e)), isDeferred: true }))
}
