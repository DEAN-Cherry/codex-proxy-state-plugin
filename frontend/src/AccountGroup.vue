<script setup lang="ts">
import { ZButton, ZTag } from '@codex-proxy/ui'
import { relative } from './overviewGroups'
import type { AccountGroupView } from './overviewGroups'
import type { ModelSummary } from './api'
import LengthTrend from './LengthTrend.vue'

defineProps<{
  title: string, account?: AccountGroupView, expanded: boolean, now: number,
  entries: { account: AccountGroupView, row: ModelSummary }[], labels: Map<string, string>,
}>()
defineEmits<{ open: [id: string, model?: string], toggle: [] }>()
const results = { matched: '匹配', unrestricted: '不限', mismatch: '不匹配' }
</script>

<template>
  <section class="group-box">
    <div class="bar bg-z-fill-quaternary px-3 py-2">
      <button v-if="entries.length" class="link min-w-0 break-all text-left font-bold" :aria-expanded="expanded" @click="$emit('toggle')">
        {{ expanded ? '▾' : '▸' }} {{ title }}
      </button>
      <strong v-else class="break-all">{{ title }}</strong>
      <ZTag v-if="entries.length" size="small">{{ entries.length }} {{ account ? '个模型' : '个账号' }}</ZTag>
      <template v-if="account">
        <ZTag v-if="account.error" type="danger" size="small">读取失败</ZTag>
        <ZTag v-else-if="account.archived" size="small">已归档 {{ account.archived }}</ZTag>
        <ZTag v-else-if="!entries.length" size="small">未观测</ZTag>
        <ZTag v-if="!account.enabled" size="small">账号停用</ZTag>
        <ZTag v-if="account.observationEnabled === false" size="small">观测停用</ZTag>
        <ZButton class="ml-auto" size="small" :aria-label="`${title} 详情与配置`" @click="$emit('open', account.accountId)">详情与配置</ZButton>
      </template>
    </div>
    <div v-if="expanded && entries.length" class="scroll" tabindex="0" role="region" :aria-label="`${title} 观测表，可横向滚动`">
      <table>
        <thead><tr><th>{{ account ? '实际发送模型' : '账号' }}</th><th>最新长度</th><th>趋势 / 较上次</th><th>最新规则</th><th>窗口不匹配 / 样本</th><th>最后观测</th></tr></thead>
        <tbody>
          <tr v-for="{ account: owner, row } in entries" :key="account ? row.model : owner.accountId">
            <th scope="row"><button class="link" @click="$emit('open', owner.accountId, row.model)">{{ account ? row.model : labels.get(owner.accountId) }}</button></th>
            <td><b>{{ row.latestLength }}</b> <span v-if="row.expired" class="muted">历史</span></td>
            <td><LengthTrend :row="row" /></td>
            <td><ZTag size="small" :type="row.validation === 'mismatch' ? 'warning' : 'default'">{{ results[row.validation] }}</ZTag></td>
            <td :class="{ 'text-z-warning-text': row.mismatched }">{{ row.expired ? '—' : `${row.mismatched} / ${row.observations}` }}</td>
            <td :title="new Date(row.lastObservedAtMs).toLocaleString('zh-CN')">{{ relative(row.lastObservedAtMs, now) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
