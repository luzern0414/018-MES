<script setup lang="ts">
import { ElOption, ElSelect } from 'element-plus'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { useMesStore } from '../../../stores/mes'
import { WO_TONE, traceUnit } from '../data'
import '../production.css'

const route = useRoute()
const mes = useMesStore()

const orders = computed(() => mes.data.workOrders)
/* 默认选进行中的工单，没有时取第一张 */
const queryOrder = typeof route.query.wo === 'string' ? route.query.wo : ''
const selected = ref(
  orders.value.find((w) => w.id === queryOrder)?.id ?? orders.value.find((w) => w.status === '进行中')?.id ?? orders.value[0]?.id ?? '',
)
const order = computed(() => orders.value.find((w) => w.id === selected.value))

/* 缺口按需求、已领和可用库存计算；还有未领数量的物料可以进入领料 */
const rows = computed(() =>
  mes.rules.shortage(selected.value).map((m) => ({
    materialId: m.materialId,
    name: m.name,
    keyPart: m.keyPart ? '是' : '否',
    trace: traceUnit(m.materialId),
    need: m.need,
    got: m.got,
    available: m.available,
    gap: m.gap,
    unit: m.unit,
    remain: m.remain,
    state: m.gap > 0 ? '缺料' : m.remain > 0 ? '待领料' : '已领齐',
  })),
)
type Row = (typeof rows.value)[number]

const columns: Column<Row>[] = [
  { key: 'name', label: '物料名称', width: 160, sortable: true },
  { key: 'keyPart', label: '是否关键件', kind: 'tag', width: 110, tones: { 是: 'info', 否: 'idle' } },
  { key: 'trace', label: '追溯单位', width: 130 },
  { key: 'need', label: '需求量', kind: 'num', width: 90, sortable: true },
  { key: 'got', label: '已领量', kind: 'num', width: 90, sortable: true },
  { key: 'available', label: '可用库存', kind: 'num', width: 100, sortable: true },
  { key: 'gap', label: '缺口', kind: 'num', width: 80, sortable: true },
  { key: 'unit', label: '单位', width: 70 },
  { key: 'state', label: '齐套状态', kind: 'tag', width: 110, tones: { 缺料: 'fault', 待领料: 'maint', 已领齐: 'run' } },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'production-bom',
  title: '用料清单',
  rows: rows.value,
  rowKey: 'materialId',
  columns,
  statusKey: 'state',
  statusOrder: ['缺料', '待领料', '已领齐'],
  searchKeys: ['name', 'trace'],
  searchPlaceholder: '搜物料名称',
  filters: [{ key: 'keyPart', label: '关键件', options: ['是', '否'] }],
  rowActions: [{ label: '领料', to: (r) => ({ path: '/stock/kitting', query: { wo: selected.value, material: r.materialId } }), show: (r) => r.remain > 0 }],
  emptyText: '该工单没有用料清单',
  pageSize: 20,
}))
</script>

<template>
  <div class="bom">
    <div class="bom__bar">
      <label class="bom__pick">
        <span>工单</span>
        <ElSelect v-model="selected" aria-label="选择工单" class="bom__select">
          <ElOption v-for="w in orders" :key="w.id" :value="w.id" :label="`${w.id} ${w.machineNo}`" />
        </ElSelect>
      </label>
      <template v-if="order">
        <span class="status-tag" :class="`status-tag--${WO_TONE[order.status]}`">{{ order.status }}</span>
        <span class="bom__meta">计划数 {{ order.qty }} 件</span>
        <RouterLink class="pd-link bom__meta" :to="`/production/orders/${order.id}`">查看工单</RouterLink>
      </template>
    </div>
    <ListPage :key="selected" :config="config" />
  </div>
</template>

<style scoped>
.bom {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
  min-width: 0;
}

.bom__bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--sp-3);
}

.bom__pick {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.bom__select {
  width: 240px;
}

.bom__meta {
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.bom__meta.pd-link {
  color: var(--action-press);
}
</style>
