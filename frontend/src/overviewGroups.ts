import type { Model, ModelSummary, OverviewAccount } from './api'
import { recentSamples } from './api'

export type RowStatus = 'matched' | 'mismatch' | 'observed' | 'unobserved' | 'expired' | 'unavailable' | 'latest' | 'live' | 'changed'
export const statusNames: Record<RowStatus, string> = {
  live: '窗口内', latest: '最新不匹配', mismatch: '窗口曾不匹配', changed: '近期长度变化',
  matched: '窗口曾匹配', observed: '窗口曾未限制',
  unobserved: '未观测', expired: '已过期 · 含归档', unavailable: '读取失败',
}

export function displayName(account: OverviewAccount, privateMode: boolean, number: number) {
  if (privateMode) return `账号 ${String(number).padStart(3, '0')}`
  const id = account.accountId
  const short = id.length > 10 ? `${id.slice(0, 4)}…${id.slice(-4)}` : id
  const name = accountLabel(account)
  return name === id ? short : `${name} · ${short}`
}

export function trend(row: ModelSummary | Model) {
  const samples = recentSamples(row)
  const changes = samples.filter((value, index) => index && samples[index - 1] !== value).length
  const delta = samples.length < 2 ? null : samples[samples.length - 1] - samples[samples.length - 2]
  const min = Math.min(...samples)
  const span = Math.max(...samples) - min
  const points = samples.map((value, i) => `${2 + 72 * i / Math.max(1, samples.length - 1)},${span ? 19 - 16 * (value - min) / span : 11}`).join(' ')
  return { samples, changes, delta, points }
}

export function relative(ms: number, now: number) {
  const minutes = Math.floor((now - ms) / 60000)
  if (minutes < 0) return new Date(ms).toLocaleString('zh-CN')
  if (minutes < 1) return '刚刚'
  if (minutes < 60) return `${minutes} 分钟前`
  return minutes < 1440 ? `${Math.floor(minutes / 60)} 小时前` : `${Math.floor(minutes / 1440)} 天前`
}

export function matches(row: ModelSummary, status: RowStatus) {
  if (row.expired || status === 'expired') return row.expired && status === 'expired'
  if (status === 'latest') return row.validation === 'mismatch'
  if (status === 'live') return true
  if (status === 'changed') return trend(row).changes > 0
  return modelStatuses(row).includes(status)
}

export function accountLabel(account: Pick<OverviewAccount, 'accountId' | 'accountName'>): string {
  return account.accountName.trim() || account.accountId
}

export function modelStatuses(model: OverviewAccount['models'][number]): RowStatus[] {
  const statuses: RowStatus[] = []
  if (model.mismatched > 0) statuses.push('mismatch')
  if (model.matched > 0) statuses.push('matched')
  if (model.observations > model.matched + model.mismatched) statuses.push('observed')
  if (model.expired) statuses.push('expired')
  return statuses.length ? statuses : ['observed']
}

export type AccountGroupView = OverviewAccount & { archived: number }
type DisplayWindow = { nowMs: number, graceMs: number }

/** 过期超过展示期限的模型收入详情的「历史 State」；筛选「已过期」时不收起。 */
export function isArchived(model: OverviewAccount['models'][number], nowMs: number, graceMs: number): boolean {
  return model.expired && nowMs - model.expiresAtMs >= graceMs
}

export function filterAccountGroups(
  accounts: OverviewAccount[],
  filters: { account: string, model: string, status: RowStatus | '' },
  display: DisplayWindow = { nowMs: 0, graceMs: Infinity },
): AccountGroupView[] {
  const accountNeedle = filters.account.trim().toLowerCase()
  const modelNeedle = filters.model.trim().toLowerCase()
  return accounts.flatMap(account => {
    if (accountNeedle && ![account.accountName, account.accountId].some(value => value.toLowerCase().includes(accountNeedle))) return []
    if (!account.models.length) {
      const status = account.error ? 'unavailable' : 'unobserved'
      return !modelNeedle && (!filters.status || filters.status === status) ? [{ ...account, archived: 0 }] : []
    }
    const candidates = account.models.filter(row => row.model.toLowerCase().includes(modelNeedle))
    const shown = filters.status === 'expired' ? candidates : candidates.filter(model => !isArchived(model, display.nowMs, display.graceMs))
    const archived = candidates.length - shown.length
    const models = shown.filter(model =>
      !filters.status || matches(model, filters.status),
    )
    // 全部模型已收起且未筛选时保留账号组，提示到详情查看历史 State。
    if (!models.length && !shown.length && !modelNeedle && !filters.status) return [{ ...account, models, archived }]
    return models.length ? [{ ...account, models, archived }] : []
  })
}

export function byModel(groups: AccountGroupView[]) {
  const buckets = new Map<string, { account: AccountGroupView, row: ModelSummary }[]>()
  for (const account of groups) for (const row of account.models) {
    const entries = buckets.get(row.model) ?? []
    entries.push({ account, row })
    buckets.set(row.model, entries)
  }
  return [...buckets]
}

export function matrixCell(group: AccountGroupView, original: OverviewAccount, name: string, display: DisplayWindow) {
  if (group.error) return '读取失败'
  const row = group.models.find(model => model.model === name)
  if (row) return row
  const hidden = original.models.find(model => model.model === name)
  if (!hidden) return '未观测'
  return isArchived(hidden, display.nowMs, display.graceMs) ? '已归档' : '筛选外'
}

export function clampPage(currentPage: number, total: number, pageSize: number): number {
  return Math.min(Math.max(1, currentPage), Math.max(1, Math.ceil(total / pageSize)))
}

export function pageGroups<T>(accounts: T[], currentPage: number, pageSize: number): T[] {
  const page = clampPage(currentPage, accounts.length, pageSize)
  return accounts.slice((page - 1) * pageSize, page * pageSize)
}
