<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ZCard, ZInput, ZTag } from '@codex-proxy/ui'
import type { Snapshot } from './api'
import LengthTrend from './LengthTrend.vue'
const props = defineProps<{ snapshot: Snapshot, initial: string }>()
const filter = ref('')
const active = ref(props.initial)
const rows = computed(() => props.snapshot.models.filter(row => row.model.toLowerCase().includes(filter.value.trim().toLowerCase())))
const model = computed(() => rows.value.find(row => row.model === active.value))
const source = { http_header: '响应头', sse_metadata: 'SSE 元数据', websocket_metadata: 'WebSocket 元数据' }
const rule = { matched: '匹配', mismatch: '不匹配', unrestricted: '未限制' }
const time = (ms: number) => new Date(ms).toLocaleString('zh-CN', { hour12: false })
const details = ref<{ focus(): void, scrollIntoView(options: { block: 'nearest' }): void }>()
watch(details, el => { el?.focus(); el?.scrollIntoView({ block: 'nearest' }) }, { flush: 'post' })
</script>

<template>
  <ZCard header="实际发送模型" padding="compact">
    <ZInput v-model="filter" aria-label="筛选模型" placeholder="筛选模型" type="search" />
    <template v-for="expired in [false, true]" :key="String(expired)">
      <template v-if="rows.some(row => row.expired === expired)">
        <h3 class="my-2 font-bold">{{ expired ? '历史 State · 已过本地窗口，仅保留摘要' : '窗口内 State' }}</h3>
        <div class="scroll" tabindex="0" role="region" :aria-label="expired ? '历史模型' : '窗口内模型'">
          <table>
            <thead><tr><th>模型</th><th>最新长度</th><th>最新规则</th><th>样本</th><th>最后观测</th><th>本地过期时间</th></tr></thead>
            <tbody><tr v-for="row in rows.filter(item => item.expired === expired)" :key="row.model" :class="{ 'bg-z-primary-container': active === row.model }">
              <th scope="row"><button class="link" :aria-expanded="active === row.model" @click="active = active === row.model ? '' : row.model">{{ row.model }}</button></th>
              <td>{{ row.latestLength }}</td><td>{{ rule[row.validation] }}</td><td>{{ row.observations }}</td><td>{{ time(row.lastObservedAtMs) }}</td><td>{{ time(row.expiresAtMs) }}</td>
            </tr></tbody>
          </table>
        </div>
      </template>
    </template>
    <p v-if="!rows.length">{{ snapshot.models.length ? '没有匹配的模型' : '未观测到 State' }}</p>
    <p class="muted mt-2">截至 {{ time(snapshot.nowMs) }} · 每账号最多 16 个模型，每模型保留窗口内最近 12 条样本，非全量审计</p>
  </ZCard>
  <section v-if="model" id="model-details" :key="model.model" ref="details" tabindex="-1" class="group-box p-3">
    <h3 class="mb-2 break-all font-bold">模型详情 · {{ model.model }}</h3>
    <p class="break-all">最新摘要 {{ model.latestFingerprint }} · {{ source[model.source] }} · {{ model.expired ? '已过期' : '窗口内' }}</p>
    <div class="bar my-2"><LengthTrend :row="model" /></div>
    <p>匹配 {{ model.matched }} · 不匹配 {{ model.mismatched }} · 未限制 {{ model.observations - model.matched - model.mismatched }}</p>
    <div class="bar my-2">长度分布 <ZTag v-for="item in model.lengths" :key="item.length">{{ item.length }} × {{ item.count }}</ZTag><span v-if="!model.lengths.length">暂无样本</span></div>
    <h4 class="font-bold">最近历史</h4>
    <div v-if="model.history.length" class="scroll" tabindex="0" role="region" aria-label="最近历史">
      <table>
        <thead><tr><th>时间</th><th>长度</th><th>摘要</th><th>来源</th><th>规则</th></tr></thead>
        <tbody><tr v-for="(item, index) in model.history" :key="index"><td>{{ time(item.observedAtMs) }}</td><td>{{ item.length }}</td><td>{{ item.fingerprint }}</td><td>{{ source[item.source] }}</td><td>{{ rule[item.validation] }}</td></tr></tbody>
      </table>
    </div>
    <p v-else class="muted">窗口内暂无历史</p>
  </section>
  <p v-else-if="active && !filter" role="status">该模型已不在当前快照中</p>
</template>
