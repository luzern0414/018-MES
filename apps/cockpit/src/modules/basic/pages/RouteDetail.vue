<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import { useMesStore } from '../../../stores/mes'
import DataTable from '../../report/components/DataTable.vue'
import type { Col } from '../../report/types'
import Facts from '../components/Facts.vue'
import { ordersUsing, requiredText, toneOfOrder, versionText } from '../data'

const route = useRoute()
const mes = useMesStore()

const rec = computed(() => mes.data.routes.find((r) => r.id === String(route.params.id)))

const identity = computed(() => {
  const r = rec.value
  return r
    ? [
        { label: '路线编号', value: r.id },
        { label: '路线名称', value: r.name },
        { label: '版本', value: versionText(r.version) },
        { label: '工序数', value: `${r.steps.length} 道` },
        { label: '必检工序', value: requiredText(r) },
      ]
    : []
})

/* 十一道工序按顺序逐道列出，作业说明保留资料原文 */
const stepCols: Col[] = [
  { key: 'order', label: '顺序' },
  { key: 'name', label: '工序名称' },
  { key: 'note', label: '作业说明' },
  { key: 'required', label: '必检标记' },
  { key: 'version', label: '版本' },
]
const steps = computed(() =>
  (rec.value?.steps ?? []).map((s) => ({ order: `第${s.no}道`, name: s.name, note: s.note, required: s.requiredInspection ? '必检' : '不必检', version: versionText(rec.value!.version), requiredFlag: s.requiredInspection })),
)

const orderCols: Col[] = [
  { key: 'id', label: '工单编号' },
  { key: 'machineNo', label: '整机编号' },
  { key: 'status', label: '状态' },
  { key: 'pinned', label: '固定路线版本' },
  { key: 'current', label: '当前版本' },
]
const orders = computed(() => ordersUsing(mes.data, 'route', rec.value?.id ?? '').map((o) => ({ ...o, pinned: versionText(o.pinned), current: versionText(rec.value?.version ?? 0) })))
</script>

<template>
  <DetailLayout :title="rec ? rec.name : '工艺路线详情'" back-to="/basic/routes">
    <p v-if="!rec" class="none">没有找到该工艺路线</p>
    <template v-else>
      <Section title="资料身份"><Facts :items="identity" /></Section>
      <Section title="工序">
        <DataTable caption="工序" :columns="stepCols" :rows="steps">
          <template #cell-note="{ value }"><span class="note">{{ value }}</span></template>
          <template #cell-required="{ row }">
            <span class="status-tag" :class="row.requiredFlag ? 'status-tag--maint' : 'status-tag--idle'">{{ row.required }}</span>
          </template>
        </DataTable>
      </Section>
      <Section title="采用该路线的工单">
        <DataTable caption="采用该路线的工单" :columns="orderCols" :rows="orders">
          <template #cell-id="{ row }"><RouterLink class="link" :to="`/production/orders/${row.id}`">{{ row.id }}</RouterLink></template>
          <template #cell-status="{ row }"><span class="status-tag" :class="`status-tag--${toneOfOrder[row.status] ?? 'idle'}`">{{ row.status }}</span></template>
        </DataTable>
      </Section>
    </template>
  </DetailLayout>
</template>

<style scoped>
.none {
  margin: 0;
  padding: var(--sp-8) 0;
  text-align: center;
  color: var(--ink-2);
}

.note {
  white-space: normal;
  display: inline-block;
  min-width: 320px;
  max-width: 520px;
}

.link {
  color: var(--action-press);
  text-decoration: none;
}

.link:hover {
  text-decoration: underline;
}
</style>
