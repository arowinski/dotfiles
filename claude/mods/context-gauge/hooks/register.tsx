import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

const WARN_AT = 70

const percent = atom({ plugin: 'context-gauge', key: 'percent' } as const, null)
const effort = atom({ plugin: 'context-gauge', key: 'effort' } as const, null)
const item = atom({ plugin: 'context-gauge', key: 'item' } as const, null)

// The work item the session's branch belongs to, by the same lookup the skills use;
// none outside a repo, on a branch with no item, or when several items list it.
async function refreshItem($: EngineInterface) {
  const found = await $.process.run(['work-item']).then(
    ({ exitCode, stdout }) => (exitCode === 0 ? stdout.trim().replace(/^.*\//, '').replace(/\.md$/, '') : null),
    () => null,
  )

  await update($, item, () => found)
}

// Stores the fill for the footer label and toasts on crossing WARN_AT; returns
// whether the context is past it, so the caller toasts once per crossing.
async function refresh($: EngineInterface, hasWarned: boolean) {
  const usage = await $.session.usage()
  const now = usage.context.percent ?? 0

  await update($, percent, () => now)

  if (now >= WARN_AT && !hasWarned) {
    $.ui.toast(`Context at ${now}% — consider /handover or /compact`)
  }

  return now >= WARN_AT
}

export const register: Register = on => {
  let hasWarned = false

  on('session.start', async ($, e, next) => {
    const result = await next(e)
    hasWarned = await refresh($, hasWarned)
    await refreshItem($)

    return result
  })

  on('tool.call', async ($, e, next) => {
    const result = await next(e)
    hasWarned = await refresh($, hasWarned)

    return result
  })

  // A branch switch or a new item lands mid-turn by Bash, Write or Edit; once
  // per turn keeps the lookup off every tool call.
  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    hasWarned = await refresh($, hasWarned)
    await refreshItem($)

    return result
  })

  on('session.compact', async ($, e, next) => {
    const result = await next(e)
    hasWarned = await refresh($, hasWarned)

    return result
  })

  // No `$` call reads the session's effort; each main-loop model request carries
  // it, so the label shows it from the first request and follows `/effort`.
  on('turn.step', async function* ($, e, next) {
    if (e.agentId === undefined) {
      await update($, effort, () => e.effort ?? null)
    }

    return yield* next(e)
  })

  // Tails the hint line: the footer's right side holds the effort indicator,
  // and a mode label there wraps to a row of its own. The tail is always dim,
  // but drawing the line itself from `hint`, plain text, would drop the engine's
  // live pills, the PR link among them.
  on('ui.render', { component: 'PromptHint' }, async ($, e, next) => {
    const now = await read($, percent)
    const level = await read($, effort)
    const id = await read($, item)

    if (now === null) {
      return next(e)
    }

    const tail = [`◔ ${now}%`, level, id].filter(part => part !== null).join(' · ')

    return next({ ...e, props: { ...e.props, tail } })
  })
}
