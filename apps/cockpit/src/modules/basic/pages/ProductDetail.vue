<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import { useMesStore } from '../../../stores/mes'
import DataTable from '../../report/components/DataTable.vue'
import type { Col } from '../../report/types'
import Facts from '../components/Facts.vue'
import { requiredText, templatesNow, toneOfOrder, traceUnit, versionText } from '../data'

const route = useRoute()
const mes = useMesStore()

const product = computed(() => mes.data.products.find((p) => p.id === String(route.params.id)))
const routeRec = computed(() => mes.data.routes.find((r) => r.id === product.value?.routeId))
const template = computed(() => templatesNow(mes.data).find((t) => t.id === product.value?.templateId))

const identity = computed(() => {
  const p = product.value
  return p
    ? [
        { label: '产品编号', value: p.id },
        { label: '产品名称', value: p.name },
        { label: '型号', value: p.model },
        { label: '版本', value: versionText(p.version) },
      ]
    : []
})
const routeFacts = computed(() => {
  const r = routeRec.value
  return r
    ? [
        { label: '路线编号', value: r.id, to: `/basic/routes/${r.id}` },
        { label: '路线名称', value: r.name },
        { label: '版本', value: versionText(r.version) },
        { label: '工序数', value: `${r.steps.length} 道` },
        { label: '必检工序', value: requiredText(r) },
      ]
    : []
})
const templateFacts = computed(() => {
  const t = template.value
  return t
    ? [
        { label: '模板编号', value: t.id, to: `/basic/templates/${t.id}` },
        { label: '模板名称', value: t.name },
        { label: '版本', value: versionText(t.version) },
        { label: '检验项数', value: `${t.items.length} 项` },
        { label: '必检项数', value: `${t.items.filter((i) => i.required).length} 项` },
      ]
    : []
})

const bomCols: Col[] = [
  { key: 'id', label: '物料编号' },
  { key: 'name', label: '物料名称' },
  { key: 'kind', label: '类别' },
  { key: 'trace', label: '追溯单位' },
  { key: 'qty', label: '每台用量', align: 'right' },
]
const bom = computed(() =>
  (mes.data.boms.find((b) => b.productId === product.value?.id)?.lines ?? []).flatMap((l) => {
    const m = mes.data.materials.find((x) => x.id === l.materialId)
    return m ? [{ id: m.id, name: m.name, kind: m.keyPart ? '关键件' : '非关键件', trace: traceUnit(m), qty: `${l.qty} ${m.unit}` }] : []
  }),
)

const orderCols: Col[] = [
  { key: 'id', label: '工单编号' },
  { key: 'machineNo', label: '整机编号' },
  { key: 'status', label: '状态' },
  { key: 'route', label: '固定路线版本' },
  { key: 'template', label: '固定检验模板版本' },
]
const orders = computed(() =>
  mes.data.workOrders
    .filter((w) => w.productId === product.value?.id)
    .map((w) => ({ id: w.id, machineNo: w.machineNo, status: w.status, route: w.snapshot ? versionText(w.snapshot.routeVersion) : '未下达', template: w.snapshot ? versionText(w.snapshot.templateVersion) : '未下达' })),
)
</script>

<template>
  <DetailLayout :title="product ? product.name : '产品详情'" back-to="/basic/products">
    <p v-if="!product" class="none">没有找到该产品</p>
    <template v-else>
      <Section title="资料身份"><Facts :items="identity" /></Section>
      <Section title="工艺路线"><Facts :items="routeFacts" /></Section>
      <Section title="检验模板"><Facts :items="templateFacts" /></Section>
      <Section title="用料清单">
        <DataTable caption="用料清单" :columns="bomCols" :rows="bom" />
      </Section>
      <Section title="关联工单">
        <DataTable caption="关联工单" :columns="orderCols" :rows="orders">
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

.link {
  color: var(--action-press);
  text-decoration: none;
}

.link:hover {
  text-decoration: underline;
}
</style>
