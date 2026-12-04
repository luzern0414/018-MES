<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import type { Tone } from '../../../framework/types'
import { useMesStore } from '../../../stores/mes'
import KeyValues, { type KeyValue } from '../../stock/components/KeyValues.vue'
import { repairViews } from '../data'

/* 报修工单详情：基本信息与全程追溯时间线，步骤是报修、响应、维修、验收 */
const route = useRoute()
const mes = useMesStore()

const id = computed(() => String(route.params.id))
const repair = computed(() => repairViews(mes.data.exceptions).find((r) => r.id === id.value))
const STATUS_TONE: Record<string, Tone> = { 待响应: 'fault', 维修中: 'maint', 待验收: 'info', 已关闭: 'run' }
const STEP_TONE: Record<string, Tone> = { 已完成: 'run', 进行中: 'info', 未开始: 'idle' }

const info = computed<KeyValue[]>(() => {
  const r = repair.value
  if (!r) return []
  const station = mes.data.workstations.find((s) => s.id === r.stationId)
  const list: KeyValue[] = [
    { label: '报修单号', text: r.id },
    { label: '状态', text: r.status, tone: STATUS_TONE[r.status] },
    { label: '设备', text: `${r.deviceId} ${r.deviceName}` },
    { label: '所在工位', text: station?.name ?? '—', to: station ? `/equipment/stations/${station.id}` : undefined },
    { label: '故障描述', text: r.desc },
    { label: '报修人', text: r.reporter },
    { label: '报修时间', text: r.reportedAt },
    { label: '处理人', text: r.handler || '—' },
  ]
  if (r.exceptionId) list.push({ label: '关联异常', text: r.exceptionId, to: { path: '/quality/exceptions', query: { q: r.exceptionId } } })
  return list
})
</script>

<template>
  <DetailLayout v-if="repair" :title="`报修单 ${repair.id}`" back-to="/equipment/repairs">
    <Section title="基本信息"><KeyValues :items="info" /></Section>
    <Section title="全程追溯">
      <ol class="tl" aria-label="全程追溯">
        <li v-for="s in repair.timeline" :key="s.step" class="tl__item" :class="{ 'is-done': s.state === '已完成', 'is-now': s.state === '进行中' }">
          <span class="tl__dot" aria-hidden="true" />
          <div class="tl__body">
            <div class="tl__head">
              <strong>{{ s.step }}</strong>
              <span class="status-tag" :class="`status-tag--${STEP_TONE[s.state]}`">{{ s.state }}</span>
            </div>
            <p class="tl__meta">{{ s.at || '—' }}<span v-if="s.by">{{ s.by }}</span></p>
            <p v-if="s.note" class="tl__note">{{ s.note }}</p>
          </div>
        </li>
      </ol>
    </Section>
  </DetailLayout>
  <DetailLayout v-else title="报修单" back-to="/equipment/repairs">
    <p class="rp__missing">没有找到报修单 {{ id }}</p>
  </DetailLayout>
</template>

<style scoped>
.tl {
  list-style: none;
  margin: 0;
  padding: 0;
}

.tl__item {
  position: relative;
  display: flex;
  gap: var(--sp-4);
  padding-bottom: var(--sp-5);
}

.tl__item:last-child {
  padding-bottom: 0;
}

.tl__item::before {
  content: '';
  position: absolute;
  left: 7px;
  top: 20px;
  bottom: 0;
  width: 2px;
  background: var(--line);
}

.tl__item:last-child::before {
  display: none;
}

.tl__dot {
  flex: none;
  width: 16px;
  height: 16px;
  margin-top: 4px;
  border: 2px solid var(--edge);
  border-radius: 50%;
  background: var(--surface);
}

.is-done .tl__dot {
  border-color: var(--success);
  background: var(--success);
}

.is-now .tl__dot {
  border-color: var(--action);
}

.tl__body {
  min-width: 0;
}

.tl__head {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
}

.tl__meta {
  margin: var(--sp-1) 0 0;
  display: flex;
  gap: var(--sp-3);
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.tl__note {
  margin: var(--sp-1) 0 0;
  font-size: var(--fs-aux);
}

.rp__missing {
  display: grid;
  place-items: center;
  min-height: 240px;
  color: var(--ink-2);
}
</style>
