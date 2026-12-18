import type { Register, ToolCallResult } from 'claude-code'

const EDIT = 'mcp__atlassian__editJiraIssue'
const COMMENT = 'mcp__atlassian__addOrEditJiraIssueComment'
const TRANSITIONS = 'mcp__atlassian__listJiraIssueTransitions'
const GET = 'mcp__atlassian__getJiraIssue'
const SEARCH = 'mcp__atlassian__searchJiraIssuesUsingJql'

type Transition = { id: string; name: string; to: { name: string } }

// Links, icons, avatars and flags wrapped around each field. The fields that
// carry most of them (status, users, issue type, priority) show up in 0-2% of
// agent replies.
const NOISE = new Set([
  'self', 'expand', 'avatarUrls', 'iconUrl', 'statusCategory', 'context', 'accountId', 'accountType', 'webUrl',
  'timeZone', 'active', 'hasScreen', 'isGlobal', 'isInitial', 'isAvailable', 'isConditional', 'isLooped',
  'subtask', 'hierarchyLevel', 'avatarId', 'entityId', 'statusColor', 'renderedFields', 'names', 'schema',
  'emailAddress',
])
const LINKED_FIELDS = new Set(['summary', 'status', 'priority', 'issuetype'])

const isEmpty = (v: unknown) =>
  v === null || v === undefined || v === '' || (typeof v === 'object' && Object.keys(v).length === 0)

// A user becomes `name (accountId)`, the id kept because an assignee or
// watcher edit takes it; a status, type or priority its name; a linked issue
// `KEY summary (status)`, or `KEY summary` when Jira sends no status. An issue fetched with only linked-issue fields
// (summary, status, ...) collapses to that one line too, on purpose.
function flatten(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(flatten)
  if (value === null || typeof value !== 'object') return value

  const o = value as Record<string, unknown>
  if ('displayName' in o && ('accountId' in o || 'avatarUrls' in o)) {
    return o.accountId === undefined ? o.displayName : `${o.displayName} (${o.accountId})`
  }
  if ('name' in o && 'id' in o && ('statusCategory' in o || 'iconUrl' in o)) return o.name

  const fields = o.fields as Record<string, unknown> | undefined
  if ('key' in o && fields?.summary !== undefined && Object.keys(fields).every(k => LINKED_FIELDS.has(k))) {
    return fields.status === undefined
      ? `${o.key} ${fields.summary}`
      : `${o.key} ${fields.summary} (${flatten(fields.status)})`
  }

  const kept = Object.fromEntries(
    Object.entries(o)
      .filter(([k]) => !NOISE.has(k))
      .map(([k, v]) => [k, flatten(v)])
      .filter(([, v]) => !isEmpty(v)),
  )
  const [only, ...rest] = Object.keys(kept)

  // The v2 endpoint sends a status, type, priority or user as a bare
  // `{name}` or `{displayName}`.
  return rest.length === 0 && (only === 'name' || only === 'displayName') ? kept[only] : kept
}

// Text that isn't JSON keeps the server's answer.
function flattened(out: ToolCallResult) {
  if (!landed(out) || out.text === undefined) return out

  try {
    return { result: JSON.stringify(flatten(JSON.parse(out.text))) }
  } catch {
    return out
  }
}

// A denied or failed call keeps the server's answer: its error text is what
// the model needs to recover.
const landed = (out: ToolCallResult) => out.deny === undefined && !out.isError

// One `id: name → status` line per transition; null when the text isn't the
// transitions JSON, so the caller keeps the server's answer.
function transitionLines(text: string) {
  try {
    const { data } = JSON.parse(text) as { data: { transitions: Transition[] } }

    return data.transitions.map(t => `${t.id}: ${t.name} → ${t.to.name}`).join('\n')
  } catch {
    return null
  }
}

export const register: Register = on => {
  // The server echoes the issue after an edit and the comment after a
  // comment; the model only needs to know it landed.
  on('tool.call', { tool: EDIT }, async ($, e, next) => {
    const out = await next(e)

    const set = Object.keys({ ...(e.fields as object), ...(e.additional_fields as object) })

    return landed(out) ? { result: `Updated ${e.issueIdOrKey}: ${set.join(', ')}` } : out
  })

  on('tool.call', { tool: COMMENT }, async ($, e, next) => {
    const out = await next(e)

    return landed(out) ? { result: `Commented on ${e.issueIdOrKey}` } : out
  })

  // Each transition carries its status category and screen and availability
  // flags; transitionJiraIssue needs only the id.
  on('tool.call', { tool: TRANSITIONS }, async ($, e, next) => {
    const out = await next(e)
    const lines = landed(out) && out.text !== undefined ? transitionLines(out.text) : null

    return lines ? { result: lines } : out
  })

  on('tool.call', { tool: GET }, async ($, e, next) => flattened(await next(e)))
  on('tool.call', { tool: SEARCH }, async ($, e, next) => flattened(await next(e)))
}
