<script setup lang="ts">
import { computed } from 'vue'
import type { ModelSummary } from './api'
import { trend } from './overviewGroups'
const props = defineProps<{ row: ModelSummary }>()
const series = computed(() => trend(props.row))
</script>

<template>
  <span v-if="series.delta !== null" class="inline-flex items-center gap-2" :title="series.samples.join(' → ')">
    <svg width="76" height="22" role="img" :aria-label="`长度由旧到新：${series.samples.join('、')}`" class="text-z-primary-text">
      <polyline :points="series.points" stroke="currentColor" fill="none" stroke-width="2" stroke-linejoin="round" />
    </svg>
    <b>{{ series.delta > 0 ? '+' : '' }}{{ series.delta }}</b>
    <span class="muted">{{ series.samples.length }} 条 · {{ series.changes }} 次变化</span>
  </span>
  <span v-else class="muted">{{ row.expired ? '窗口已过' : series.samples.length ? '仅 1 条' : '无趋势样本' }}</span>
</template>
