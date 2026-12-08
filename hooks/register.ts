import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { BalanceLine } from '../types'

const BALANCE_URL = 'https://api.deepseek.com/user/balance'
const REFRESH_MS = 60_000
const TIMEOUT_MS = 10_000

const line = atom({ plugin: 'show-deepseek-balance', key: 'line' } as const, null)

type BalanceInfo = {
  currency: string
  total_balance: string
}

type BalanceResponse = {
  is_available?: boolean
  balance_infos?: BalanceInfo[]
}

/** True only for an HTTPS deepseek.com host or a real subdomain of it. */
function isDeepSeekBase(base: string | undefined): boolean {
  if (!base) return false

  try {
    const url = new URL(base)
    if (url.protocol !== 'https:') return false

    const host = url.hostname.toLowerCase()
    return host === 'deepseek.com' || host.endsWith('.deepseek.com')
  } catch {
    return false
  }
}

/**
 * Prefer Claude Code's token only when the Anthropic base URL is DeepSeek's.
 * Otherwise use DEEPSEEK_API_KEY, so a non-DeepSeek token is never sent to
 * DeepSeek.
 */
async function resolveKey($: EngineInterface): Promise<string | null> {
  if (isDeepSeekBase(await $.env.get('ANTHROPIC_BASE_URL'))) {
    const token = await $.env.get('ANTHROPIC_AUTH_TOKEN')
    if (token) return token
  }

  return (await $.env.get('DEEPSEEK_API_KEY')) ?? null
}

/** Fetches and formats one line; throws on any unusable answer. */
async function fetchBalance($: EngineInterface, key: string): Promise<string> {
  const res = await $.http.fetch(BALANCE_URL, {
    headers: { Authorization: `Bearer ${key}` },
    timeoutMs: TIMEOUT_MS,
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)

  const data = JSON.parse(res.text) as BalanceResponse
  const infos = data.balance_infos ?? []
  const info = infos.find(b => b.currency === 'CNY') ?? infos.find(b => b.currency === 'USD')
  if (!info) throw new Error('no CNY or USD balance')

  const symbol = info.currency === 'CNY' ? '¥' : '$'
  const value = Number(info.total_balance)
  const amount = Number.isFinite(value) ? value.toFixed(2) : info.total_balance
  const suffix = data.is_available === false ? ' (余额不足)' : ''

  return `DeepSeek 余额 ${symbol}${amount}${suffix} (${getNowTime()})`
}

async function refresh($: EngineInterface): Promise<void> {
  let text: BalanceLine

  try {
    const key = await resolveKey($)
    text = key ? await fetchBalance($, key) : 'DeepSeek 未配置 Key'
  } catch {
    text = 'DeepSeek 获取失败'
  }

  await update($, line, () => text)
}

export const register: Register = on => {
  on('session.start', ($, e, next) => {
    // Immediate first fetch, then a fixed 60 s period. The callbacks stay
    // synchronous so a slow network call never stretches the period.
    $.clock.after(0, () => {
      void refresh($)
    })
    $.clock.every(REFRESH_MS, () => {
      void refresh($)
    })

    return next(e)
  })

  on('ui.render', { component: 'StatusLine' }, async ($, e, next) => {
    const mine = await read($, line)
    if (mine === null) return next(e)

    // Preserve an existing settings statusLine command; do not replace it.
    const text = e.props.text ? `${e.props.text} · ${mine}` : mine

    return next({ ...e, props: { ...e.props, text } })
  })
}

function getNowTime(): string {
  const now = new Date()
  const YYYY = now.getFullYear()
  const MM = String(now.getMonth() + 1).padStart(2, '0')
  const DD = String(now.getDate()).padStart(2, '0')
  const HH = String(now.getHours()).padStart(2, '0')
  const mm = String(now.getMinutes()).padStart(2, '0')
  const ss = String(now.getSeconds()).padStart(2, '0')
  return `${YYYY}-${MM}-${DD} ${HH}:${mm}:${ss}`
}
