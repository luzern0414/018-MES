<script setup lang="ts">
import { ElOption, ElSelect } from 'element-plus'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig, Tone } from '../../../framework/types'
import { useMesStore } from '../../../stores/mes'
import Metrics from '../components/Metrics.vue'
import { IN_PROGRESS } from '../data'

/* 物料齐套：选一张工单，按它的物料清单核对需求、已领、可用库存与缺口，领料进独立页面 */
const mes = useMesStore()
const route = useRoute()

const orders = computed(() => mes.data.workOrders)
const pickInitial = () => {
  const q = route.query.wo
  if (typeof q === 'string' && orders.value.some((w) => w.id === q)) return q
  return (orders.value.find((w) => w.status === '进行中') ?? orders.value[0])?.id ?? ''
}
const wo = ref(pickInitial())
const order = computed(() => orders.value.find((w) => w.id === wo.value))
const WO_TONE: Record<string, Tone> = { 草稿: 'idle', 待开工: 'info', 进行中: 'run', 待检验: 'maint', 已完成: 'run' }
const canIssue = computed(() => !!order.value && IN_PROGRESS.includes(order.value.status))

const rows = computed(() =>
  mes.rules.shortage(wo.value).map((s) => ({
    id: s.materialId,
    name: s.name,
    key: s.keyPart ? '是' : '否',
    need: s.need,
    got: s.got,
    remain: s.remain,
    available: s.available,
    gap: s.gap,
    unit: s.unit,
  })),
)
type Row = (typeof rows.value)[number]

const metrics = computed(() => {
  const keys = rows.value.filter((r) => r.key === '是')
  return [
    { value: `${keys.filter((r) => r.got >= r.need).length}/${keys.length}`, name: '关键件已领与需求', unit: '项' },
    { value: rows.value.filter((r) => r.gap > 0).length, name: '缺口项数' },
  ]
})

const columns: Column<Row>[] = [
  { key: 'name', label: '物料名称', width: 160, sortable: true },
  { key: 'key', label: '关键件', kind: 'tag', width: 96, tones: { 是: 'info', 否: 'idle' } },
  { key: 'need', label: '需求量', kind: 'num', width: 96, sortable: true },
  { key: 'got', label: '已领量', kind: 'num', width: 96, sortable: true },
  { key: 'remain', label: '剩余需求', kind: 'num', width: 104, sortable: true },
  { key: 'available', label: '可用库存', kind: 'num', width: 104, sortable: true },
  { key: 'gap', label: '缺口', kind: 'num', width: 120, sortable: true, badge: (r) => (r.gap > 0 ? { text: '缺料', tone: 'fault' } : null) },
  { key: 'unit', label: '单位', width: 80 },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'stock-kitting',
  title: '物料需求',
  rows: rows.value,
  rowKey: 'id',
  columns,
  searchKeys: ['name'],
  searchPlaceholder: '搜物料名称',
  pageSize: 20,
  rowActions: [{ label: '领料', to: (r) => ({ path: '/stock/kitting/issue', query: { wo: wo.value, material: r.id } }), show: (r) => canIssue.value && r.remain > 0 }],
}))
</script>

<template>
  <div class="kit">
    <div class="kit__pick">
      <label class="kit__field">
        <span>工单</span>
        <ElSelect v-model="wo" class="kit__select" aria-label="选择工单">
          <ElOption v-for="w in orders" :key="w.id" :value="w.id" :label="`${w.id} ${w.machineNo} ${w.status}`" />
        </ElSelect>
      </label>
      <template v-if="order">
        <span class="status-tag" :class="`status-tag--${WO_TONE[order.status] ?? 'idle'}`">{{ order.status }}</span>
        <span class="kit__meta">整机编号 {{ order.machineNo }}</span>
      </template>
    </div>
    <Metrics label="齐套指标" :items="metrics" />
    <ListPage :config="config" />
  </div>
</template>

<style scoped>
.kit {
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
  min-width: 0;
}

.kit__pick {
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  flex-wrap: wrap;
}

.kit__field {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  font-size: var(--fs-aux);
  color: var(--ink-2);
  white-space: nowrap;
}

.kit__select {
  width: 320px;
}

.kit__meta {
  font-size: var(--fs-aux);
  color: var(--ink-2);
}
</style>
