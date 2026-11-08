import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

const percent = atom({ plugin: 'context-gauge', key: 'percent' } as const, null)
const effort = atom({ plugin: 'context-gauge', key: 'effort' } as const, null)
const item = atom({ plugin: 'context-gauge', key: 'item' } as const, null)
const compactAt = { plugin: 'work-relay', key: 'compactAt' } as const

function clockTime(ms: number) {
  const at = new Date(ms)

  return `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`
}

// The work item the session's branch belongs to, by the same lookup the skills use;
// none outside a repo, on a branch with no item, or when several items list it.
async function refreshItem($: EngineInterface) {
  const found = await $.process.run(['work-item']).then(
    ({ exitCode, stdout }) => (exitCode === 0 ? stdout.trim().replace(/^.*\//, '').replace(/\.md$/, '') : null),
    () => null,
  )

  await update($, item, () => found)
}

async function refresh($: EngineInterface) {
  const usage = await $.session.usage()

  await update($, percent, () => usage.context.percent ?? 0)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    await refresh($)
    await refreshItem($)

    return result
  })

  on('tool.call', async ($, e, next) => {
    const result = await next(e)
    await refresh($)

    return result
  })

  // A branch switch or a new item lands mid-turn by Bash, Write or Edit; once
  // per turn keeps the lookup off every tool call.
  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    await refresh($)
    await refreshItem($)

    return result
  })

  on('session.compact', async ($, e, next) => {
    const result = await next(e)
    await refresh($)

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
    const { value: compactsAt = null } = await $.state.get(compactAt)

    if (now === null) {
      return next(e)
    }

    const compacts = compactsAt === null ? null : `compacts ${clockTime(compactsAt)}`
    const tail = [`◔ ${now}%`, compacts, level, id].filter(part => part !== null).join(' · ')

    return next({ ...e, props: { ...e.props, tail } })
  })
}
