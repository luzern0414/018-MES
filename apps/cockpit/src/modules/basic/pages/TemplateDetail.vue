<script setup lang="ts">
import { ElButton } from 'element-plus'
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DetailLayout from '../../../framework/DetailLayout.vue'
import Section from '../../../framework/Section.vue'
import { useMesStore } from '../../../stores/mes'
import DataTable from '../../report/components/DataTable.vue'
import type { Col } from '../../report/types'
import Facts from '../components/Facts.vue'
import { ordersUsing, templatesNow, toneOfOrder, versionText } from '../data'
import { versionsOf } from '../store'

const route = useRoute()
const router = useRouter()
const mes = useMesStore()

const tpl = computed(() => templatesNow(mes.data).find((t) => t.id === String(route.params.id)))
const history = computed(() => versionsOf(tpl.value?.id ?? '', mes.data.templates))

const identity = computed(() => {
  const t = tpl.value
  if (!t) return []
  const last = history.value[0]
  const products = mes.data.products.filter((p) => p.templateId === t.id)
  return [
    { label: '模板编号', value: t.id },
    { label: '模板名称', value: t.name },
    { label: '版本', value: versionText(t.version) },
    { label: '检验项数', value: `${t.items.length} 项` },
    { label: '最近保存', value: last?.at ? `${last.at}　${last.byRole}` : '初始资料' },
    ...products.map((p) => ({ label: '关联产品', value: p.name, to: `/basic/products/${p.id}` })),
  ]
})

const itemCols: Col[] = [
  { key: 'id', label: '检验项编号' },
  { key: 'name', label: '检验项' },
  { key: 'unit', label: '单位' },
  { key: 'lower', label: '下限', align: 'right' },
  { key: 'upper', label: '上限', align: 'right' },
  { key: 'required', label: '是否必检' },
]
const items = computed(() => (tpl.value?.items ?? []).map((i) => ({ ...i, lower: String(i.lower), upper: String(i.upper), requiredText: i.required ? '必检' : '不必检' })))

const versionCols: Col[] = [
  { key: 'version', label: '版本' },
  { key: 'at', label: '保存时间' },
  { key: 'byRole', label: '保存人' },
  { key: 'itemCount', label: '检验项数', align: 'right' },
  { key: 'state', label: '状态' },
]
const versions = computed(() =>
  history.value.map((v) => ({ version: versionText(v.version), at: v.at || '初始资料', byRole: v.byRole, itemCount: `${v.itemCount} 项`, state: v.version === tpl.value?.version ? '当前版本' : '历史版本' })),
)

const orderCols: Col[] = [
  { key: 'id', label: '工单编号' },
  { key: 'machineNo', label: '整机编号' },
  { key: 'status', label: '状态' },
  { key: 'pinned', label: '固定模板版本' },
  { key: 'current', label: '当前版本' },
]
const orders = computed(() => ordersUsing(mes.data, 'template', tpl.value?.id ?? '').map((o) => ({ ...o, pinned: versionText(o.pinned), current: versionText(tpl.value?.version ?? 0) })))
</script>

<template>
  <DetailLayout :title="tpl ? tpl.name : '检验模板详情'" back-to="/basic/templates">
    <template v-if="tpl" #actions>
      <ElButton type="primary" @click="router.push(`/basic/templates/${tpl.id}/edit`)">编辑</ElButton>
    </template>

    <p v-if="!tpl" class="none">没有找到该检验模板</p>
    <template v-else>
      <Section title="资料身份"><Facts :items="identity" /></Section>
      <Section title="检验项">
        <DataTable caption="检验项" :columns="itemCols" :rows="items">
          <template #cell-required="{ row }">
            <span class="status-tag" :class="row.required ? 'status-tag--maint' : 'status-tag--idle'">{{ row.requiredText }}</span>
          </template>
        </DataTable>
      </Section>
      <Section title="版本记录">
        <DataTable caption="版本记录" :columns="versionCols" :rows="versions">
          <template #cell-state="{ value }">
            <span class="status-tag" :class="value === '当前版本' ? 'status-tag--run' : 'status-tag--idle'">{{ value }}</span>
          </template>
        </DataTable>
      </Section>
      <Section title="采用该模板的工单">
        <DataTable caption="采用该模板的工单" :columns="orderCols" :rows="orders">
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
