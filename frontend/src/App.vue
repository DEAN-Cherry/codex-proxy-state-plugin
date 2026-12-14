<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ZButton, ZCard, ZConfigProvider, ZEmpty, ZInput, ZPagination, ZTag } from '@codex-proxy/ui'
import { zhHans } from '@codex-proxy/ui/locale'
import AccountGroup from './AccountGroup.vue'
import AccountDialog from './AccountDialog.vue'
import { useState } from './useState'
import { byModel, clampPage, displayName, filterAccountGroups, matrixCell, pageGroups, relative, statusNames } from './overviewGroups'
import type { RowStatus } from './overviewGroups'

const s = useState()
const views = ['账号', '按模型', '对比矩阵']
const view = ref(views[0])
const privateMode = ref(false)
const account = ref('')
const model = ref('')
const initial = ref('')
const status = ref<RowStatus | ''>('')
const sort = ref('目录顺序')
const page = ref(1)
const size = ref(10)
const graceKey = 'state-observer:expired-grace-hours'
const options = [0, 1, 6, 24, 168]
const hours = ref(0)
try {
  const saved = Number(window.localStorage.getItem(graceKey))
  if (options.includes(saved)) hours.value = saved
} catch { /* 宿主沙箱可能禁用本地存储 */ }
watch(hours, value => {
  try { window.localStorage.setItem(graceKey, String(value)) } catch { /* 仅本次生效 */ }
})
const originals = computed(() => new Map(s.accounts.value.map(item => [item.accountId, item])))
const labels = computed(() => new Map(s.accounts.value.map((item, index) => [item.accountId, displayName(item, privateMode.value, index + 1)])))
const display = computed(() => ({ nowMs: s.nowMs.value, graceMs: hours.value * 3_600_000 }))
function select(key: RowStatus | '') {
  return filterAccountGroups(s.accounts.value, { account: privateMode.value ? '' : account.value, model: model.value, status: key },
    display.value)
}
const metrics = computed(() => (['', 'live', 'latest', 'mismatch', 'changed', 'expired', 'unobserved', 'unavailable'] as const).map(key => {
  const rows = select(key)
  return { key, title: key ? statusNames[key] : '全部状态', count: rows.length, models: rows.reduce((n, item) => n + item.models.length, 0) }
}))
const groups = computed(() => {
  const rows = select(status.value)
  if (sort.value === '名称') return rows.sort((a, b) => labels.value.get(a.accountId)!.localeCompare(labels.value.get(b.accountId)!, 'zh-CN'))
  if (sort.value === '最近观测') return rows.sort((a, b) => Math.max(0, ...b.models.map(m => m.lastObservedAtMs)) - Math.max(0, ...a.models.map(m => m.lastObservedAtMs)))
  if (sort.value === '模型数') return rows.sort((a, b) => b.models.length - a.models.length)
  return rows
})
const buckets = computed(() => byModel(groups.value))
const modelView = computed(() => view.value === '按模型')
watch(status, key => {
  if (modelView.value && (key === 'unavailable' || key === 'unobserved')) view.value = '账号'
})
const total = computed(() => modelView.value ? buckets.value.length : groups.value.length)
const visible = computed(() => pageGroups(groups.value, page.value, size.value))
const modelPage = computed(() => pageGroups(buckets.value, page.value, size.value))
const columns = computed(() => byModel(visible.value).map(([name]) => name))
const matrix = computed(() => visible.value.map(group => ({ id: group.accountId,
  cells: columns.value.map(name => ({ name, value: matrixCell(group, originals.value.get(group.accountId)!, name, display.value) })),
})))
const collapsed = ref(new Set<string>())
function toggle(key: string) {
  if (!collapsed.value.delete(key)) collapsed.value.add(key)
}
function expandAll(open: boolean) {
  const keys = modelView.value ? buckets.value.map(([name]) => `model:${name}`) : groups.value.map(row => `account:${row.accountId}`)
  for (const key of keys) {
    if (open) collapsed.value.delete(key)
    else collapsed.value.add(key)
  }
}
function open(id: string, name = '') {
  initial.value = name
  void s.openAccount(id)
}
watch([account, model, status, hours, sort, size, view, privateMode], () => { page.value = 1 })
watch(total, value => { page.value = clampPage(page.value, value, size.value) })
</script>

<template>
  <ZConfigProvider :locale="zhHans">
  <main class="grid min-w-0 gap-3 font-sans text-z-sm text-z-text">
    <ZCard padding="compact" aria-label="账号概况范围">
      <div class="bar">
        <ZTag type="primary">{{ s.complete.value ? '全部' : '已加载' }} {{ s.accounts.value.length }} 个账号</ZTag>
        <span v-if="s.nowMs.value" class="muted">更新于 {{ new Date(s.nowMs.value).toLocaleTimeString('zh-CN') }} · {{ relative(s.nowMs.value, s.clock.value) }}</span>
        <span v-if="s.loading.value" role="status">加载中 · {{ s.progress.value }} 个账号</span>
        <span v-else-if="s.cancelled.value">已取消加载</span>
        <label class="bar sm:ml-auto"><input v-model="privateMode" type="checkbox">隐私模式</label>
        <label class="bar">自动刷新<select v-model.number="s.interval.value"><option :value="0">关</option><option v-for="n in [15,30,60,300]" :key="n" :value="n">{{ n }} 秒</option></select></label>
        <ZButton v-if="s.loading.value" size="small" @click="s.cancelOverview()">取消加载</ZButton>
        <ZButton v-else size="small" type="primary" @click="s.loadOverview()">{{ s.nextCursor.value ? '继续加载' : '刷新概况' }}</ZButton>
      </div>
      <div v-if="s.overviewError.value" role="alert" class="bar mt-2 text-z-error-text">
        {{ privateMode ? '概况读取失败' : s.overviewError.value }}{{ s.accounts.value.length ? ' · 仍显示上次加载的数据' : '' }}
        <ZButton size="small" @click="s.loadOverview('reload')">重新加载</ZButton>
      </div>
    </ZCard>
    <section class="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8" aria-label="已加载账号统计">
      <ZCard v-for="item in metrics" :key="item.key" as="article" padding="none">
        <button class="metric" :aria-pressed="status === item.key" @click="status = status === item.key ? '' : item.key">
          <span>{{ item.title }}</span>
          <span><b class="text-z-xl">{{ item.count }}</b> 账号</span>
          <span class="muted">{{ item.key === 'unavailable' ? '模型未知' : `${item.models} 个模型记录` }}</span>
        </button>
      </ZCard>
    </section>
    <ZCard padding="compact">
      <div class="bar">
        <button v-for="name in views" :key="name" class="tab" :aria-pressed="view === name" @click="view = name">{{ name }}</button>
        <span class="muted">{{ groups.length }} 个账号 · {{ buckets.length }} 种模型</span>
        <label class="bar sm:ml-auto">账号排序<select v-model="sort"><option v-for="name in ['目录顺序','最近观测','名称','模型数']" :key="name">{{ name }}</option></select></label>
        <template v-if="view !== '对比矩阵'">
          <ZButton size="small" @click="expandAll(true)">全部展开</ZButton><ZButton size="small" @click="expandAll(false)">全部收起</ZButton>
        </template>
      </div>
      <div class="my-3 grid min-w-0 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <ZInput v-if="!privateMode" id="account-filter" v-model="account" aria-label="账号名称或 ID" placeholder="搜索名称或 ID" type="search" clearable />
        <span v-else class="muted self-center">隐私模式 · 已暂停账号搜索</span>
        <ZInput id="model-filter" v-model="model" aria-label="筛选模型" placeholder="搜索实际发送模型" type="search" clearable />
        <select id="status-filter" v-model="status" aria-label="状态"><option value="">全部状态</option><option v-for="(name, key) in statusNames" :key="key" :value="key">{{ name }}</option></select>
        <select id="grace-filter" v-model.number="hours" aria-label="过期展示期限"><option v-for="h in options" :key="h" :value="h">{{ h ? `过期后再展示 ${h} 小时` : '仅显示窗口内' }}</option></select>
      </div>
      <p class="muted">卡片按已加载账号和搜索条件统计，点击切换状态。已过期含全部归档；过期仅指本地保留窗口，不代表上游有效性。趋势取最近至多 12 条样本，不是全量审计。</p>
      <p v-if="!s.complete.value" class="muted">加载尚未完成，统计与筛选只覆盖已加载部分。</p>
      <p v-if="modelView" class="muted">按模型整组分页，仅列出可见记录；未观测、读取失败和仅归档账号请切回账号视图查看。</p>
      <p v-if="view === '对比矩阵'" class="muted">列为本页可见模型，单元格为最新长度与规则结果。未观测仅表示当前没有记录。</p>
      <ZEmpty v-if="!total" class="my-3" :title="s.loading.value ? '正在读取概况' : !s.accounts.value.length ? (s.overviewError.value ? '概况不可用' : '暂无账号') : '没有匹配的记录'" surface="none" />
      <div v-else class="my-3 grid min-w-0 gap-2">
        <template v-if="view === '账号'">
          <AccountGroup v-for="item in visible" :key="item.accountId" :account="item" :labels="labels" :title="labels.get(item.accountId)!"
            :entries="item.models.map(row => ({ account: item, row }))" :expanded="!collapsed.has(`account:${item.accountId}`)" :now="s.clock.value" @toggle="toggle(`account:${item.accountId}`)" @open="open" />
        </template>
        <template v-else-if="modelView">
          <AccountGroup v-for="[name, entries] in modelPage" :key="name" :labels="labels" :title="name" :entries="entries"
            :expanded="!collapsed.has(`model:${name}`)" :now="s.clock.value" @toggle="toggle(`model:${name}`)" @open="open" />
        </template>
        <div v-else class="scroll group-box" role="region" aria-label="对比矩阵，可横向滚动" tabindex="0">
          <table>
            <thead><tr><th>账号</th><th v-for="name in columns" :key="name">{{ name }}</th></tr></thead>
            <tbody><tr v-for="(item, i) in matrix" :key="item.id">
              <th scope="row"><button class="link" @click="open(item.id)">{{ labels.get(item.id) }}</button>
                <span v-if="!visible[i].models.length"> · {{ visible[i].error ? '读取失败' : visible[i].archived ? '已归档' : '未观测' }}</span>
              </th>
              <td v-for="cell in item.cells" :key="cell.name">
                <span v-if="typeof cell.value === 'string' && cell.value !== '已归档'" class="muted">{{ cell.value }}</span>
                <button v-else class="link" @click="open(item.id, cell.name)">
                  <span class="sr-only">{{ labels.get(item.id) }} {{ cell.name }} 模型详情</span>
                  <template v-if="typeof cell.value === 'string'">{{ cell.value }}</template>
                  <template v-else>{{ cell.value.expired ? '历史 ' : '' }}{{ cell.value.latestLength }} · {{ { mismatch: '不匹配', matched: '匹配', unrestricted: '不限' }[cell.value.validation] }}</template>
                </button>
              </td>
            </tr></tbody>
          </table>
        </div>
      </div>
      <ZPagination v-model:current-page="page" v-model:page-size="size" :total="total" :page-sizes="[10,20,50]" />
    </ZCard>
    <ZCard padding="compact">
      <details><summary class="cursor-pointer font-bold">观测范围与诊断</summary>
        <p class="muted">仅记录业务响应中的 State 元数据，不主动请求模型或刷新 State。以下为当前进程计数。</p>
        <p v-if="s.diagnostics.value">未归属 {{ s.diagnostics.value.unattributed }} · 丢弃 {{ s.diagnostics.value.dropped }} · 存储失败 {{ s.diagnostics.value.storageFailures }}</p>
      </details>
    </ZCard>
    <AccountDialog :state="s" :private-mode="privateMode" :initial="initial" :name="labels.get(s.activeAccountId.value) ?? '账号详情'" />
  </main>
  </ZConfigProvider>
</template>
