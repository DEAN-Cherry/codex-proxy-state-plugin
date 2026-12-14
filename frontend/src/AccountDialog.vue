<script setup lang="ts">
import { nextTick, watch } from 'vue'
import { ZButton, ZCard, ZConfirmDialog, ZDialog, ZInput } from '@codex-proxy/ui'
import type { useState } from './useState'
import ObservationTable from './ObservationTable.vue'

const props = defineProps<{ state: ReturnType<typeof useState>, name: string, privateMode: boolean, initial: string }>()
const s = props.state
watch(s.saving, async saving => {
  if (!saving && s.modalOpen.value) {
    await nextTick()
    document.getElementById('account-close')?.focus()
  }
})
function locate() {
  const detail = document.getElementById('model-details')
  detail?.focus()
  detail?.scrollIntoView({ block: 'nearest' })
}
</script>

<template>
  <ZDialog :model-value="s.modalOpen.value" :title="name" :description="privateMode ? undefined : s.activeAccountId.value"
    width="62rem" destroy-on-close :before-close="() => { s.requestClose(); return false }" @opened="locate">
    <div class="grid min-w-0 gap-3 text-z-sm">
      <div class="bar">
        <ZButton size="small" :disabled="s.saving.value" :loading="s.detailLoading.value" @click="s.refreshDetail()">{{ s.detailError.value ? '重试' : '刷新详情' }}</ZButton>
        <span v-if="s.detailError.value" role="alert" class="text-z-error-text">{{ privateMode ? '详情读取失败' : s.detailError.value }}</span>
        <span v-if="s.detailLoading.value" role="status">正在读取账号观测与配置</span>
        <span v-if="s.interval.value" class="muted">详情打开期间暂停自动刷新</span>
      </div>
      <template v-if="s.snapshot.value">
        <ObservationTable :key="s.snapshot.value.accountId" :snapshot="s.snapshot.value" :initial="initial" />
        <ZCard header="账号配置" padding="compact">
          <form @submit.prevent="s.save()">
            <fieldset :disabled="s.saving.value || s.detailLoading.value" class="grid min-w-0 gap-3 sm:grid-cols-2">
              <label class="bar"><input v-model="s.enabled.value" type="checkbox">启用观测</label>
              <div><label for="models">观察模型 · 逗号分隔，留空观察全部</label><ZInput id="models" v-model="s.models.value" /></div>
              <div><label for="rules">长度规则 · 留空不限，支持闭区间</label><ZInput id="rules" v-model="s.lengthRules.value" placeholder="200,300,400-500" /></div>
              <div><label for="retention">本地保留时间（1–168 小时）</label><ZInput id="retention" v-model="s.retention.value" type="number" min="1" max="168" step="1" required /></div>
            </fieldset>
          </form>
        </ZCard>
      </template>
    </div>
    <template #footer>
      <div class="bar w-full justify-end text-z-sm">
        <div v-if="s.conflict.value" role="alert" class="bar basis-full text-z-warning-text">
          配置已被其他页面修改，草稿仍保留
          <ZButton size="small" :disabled="s.detailLoading.value" @click="s.refreshDetail(true)">放弃草稿并载入最新配置</ZButton>
        </div>
        <p v-if="s.formError.value" role="alert" class="text-z-error-text">{{ privateMode ? '保存失败，请检查配置并重试' : s.formError.value }}</p>
        <p v-if="s.notice.value" role="status" class="text-z-success-text">{{ s.notice.value }}</p>
        <ZButton v-if="s.snapshot.value && s.dirty.value && !s.conflict.value" :disabled="s.saving.value || s.detailLoading.value" @click="s.setDraft(s.snapshot.value.settings, s.snapshot.value.version)">放弃修改</ZButton>
        <ZButton type="primary" :loading="s.saving.value" :disabled="s.loading.value || !s.snapshot.value || s.detailLoading.value || s.conflict.value || (!s.dirty.value && s.snapshot.value.version !== null)" @click="s.save()">保存配置</ZButton>
        <ZButton id="account-close" :disabled="s.saving.value" @click="s.requestClose()">关闭</ZButton>
      </div>
    </template>
  </ZDialog>
  <ZConfirmDialog v-model="s.confirmClose.value" title="放弃未保存的配置草稿" confirm-text="放弃并关闭" destructive @confirm="s.confirmDiscardClose()">
    当前账号配置有未保存修改，关闭后将丢失草稿
  </ZConfirmDialog>
</template>
