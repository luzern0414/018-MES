<script setup lang="ts">
import { computed } from 'vue'
import { icon } from '../../../composables/icons'
import { STATUS_CLASS, useTwinStore } from '../../../stores/twin'

const twin = useTwinStore()
const sel = computed(() => twin.selected)

interface Tile {
  key: string
  title: string
  icon: string
  value: string
  unit: string
  note: string
  tone: '' | 'warn' | 'bad' | 'muted'
}

/* 六个指标都是 MES 记录与规则的结果：工单、工序、进度分子分母、物料、检验状态、异常 */
const tiles = computed<Tile[]>(() => {
  const s = sel.value
  const none = !s.wo
  const miss = s.missing.length
  const insp = s.inspection
  const blocking = s.exceptions.filter((e) => e.blocking).length
  return [
    {
      key: 'wo',
      title: '工单状态',
      icon: icon('solid', 'work-order'),
      value: s.wo?.status ?? '—',
      unit: '',
      note: none ? '无任务' : s.delayText || '按期',
      tone: none ? 'muted' : s.delayText ? 'bad' : '',
    },
    {
      key: 'step',
      title: '当前工序',
      icon: icon('solid', 'process'),
      value: s.op ? String(s.op.stepNo) : '—',
      unit: s.op ? '/ 11 道' : '',
      note: s.op ? (s.op.status === '已暂停' ? '已暂停' : s.occState === '等待检验' ? '全部完成' : s.op.status) : '无任务',
      tone: !s.op ? 'muted' : s.op.status === '已暂停' ? 'warn' : '',
    },
    {
      key: 'progress',
      title: '工序进度',
      icon: icon('solid', 'status-run'),
      value: s.progress ? `${s.progress.done}/${s.progress.total}` : '—',
      unit: s.progress ? '道' : '',
      note: s.progress ? `完成 ${Math.round((s.progress.done / s.progress.total) * 100)}%` : '无分母',
      tone: s.progress ? '' : 'muted',
    },
    {
      key: 'material',
      title: '关键件登记',
      icon: icon('solid', 'storage'),
      value: s.keyParts ? `${s.keyParts.registered}/${s.keyParts.total}` : '—',
      unit: s.keyParts ? '种' : '',
      note: !s.op ? '无任务' : miss ? `缺 ${s.missing.join('、')}` : '物料齐套',
      tone: !s.op ? 'muted' : miss ? 'bad' : '',
    },
    {
      key: 'inspect',
      title: '整机检验',
      icon: icon('solid', 'inspect'),
      value: insp ?? '—',
      unit: '',
      note: insp ? '必检项汇总' : '未到必检工序',
      tone: insp === '不合格' ? 'bad' : insp === '待检' || insp === '检验中' ? 'warn' : insp === '合格' ? '' : 'muted',
    },
    {
      key: 'ex',
      title: '未关闭异常',
      icon: icon('solid', 'alert'),
      value: String(s.exceptions.length),
      unit: '项',
      note: s.exceptions.length ? (blocking ? `阻断 ${blocking} 项` : '均不阻断') : '无',
      tone: blocking ? 'bad' : s.exceptions.length ? 'warn' : '',
    },
  ]
})
</script>

<template>
  <section class="module" aria-labelledby="device-title">
    <h2 id="device-title" class="module__title">设备总览</h2>
    <div class="card device">
      <header class="device__head">
        <div class="device__object">
          <span class="device__name">{{ sel.station.name }}</span>
          <span class="device__meta">{{ sel.teamName }}　{{ sel.machineNo ?? '工位上没有整机' }}</span>
        </div>
        <span class="status-tag" :class="STATUS_CLASS[sel.status]">{{ sel.status }}</span>
      </header>
      <ul class="tiles">
        <li v-for="t in tiles" :key="t.key" class="tile" :class="t.tone && `tile--${t.tone}`">
          <span class="tile__title">
            <img v-if="t.icon" :src="t.icon" alt="" />
            {{ t.title }}
          </span>
          <span class="tile__value">
            <strong>{{ t.value }}</strong>
            <span v-if="t.unit">{{ t.unit }}</span>
          </span>
          <span class="tile__note">{{ t.note }}</span>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.device {
  display: flex;
  flex-direction: column;
  gap: var(--sp-3);
}

.device__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-3);
}

.device__object {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.4;
}

.device__name {
  font-size: var(--fs-body);
  font-weight: 600;
  white-space: nowrap;
}

.device__meta {
  font-size: var(--fs-aux);
  color: var(--ink-2);
  white-space: nowrap;
}

.tiles {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--sp-2);
}

.tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: var(--sp-2);
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: var(--r-2);
  line-height: 1.3;
  min-width: 0;
}

.tile__title {
  display: inline-flex;
  align-items: center;
  gap: var(--sp-1);
  font-size: var(--fs-aux);
  color: var(--ink-2);
  white-space: nowrap;
}

.tile__title img {
  width: 24px;
  height: 24px;
}

.tile__value {
  display: inline-flex;
  align-items: baseline;
  gap: var(--sp-1);
  white-space: nowrap;
}

.tile__value strong {
  font-size: 24px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--ink);
}

.tile__value span {
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.tile__note {
  font-size: var(--fs-mini);
  color: var(--success-ink);
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tile--warn .tile__value strong,
.tile--warn .tile__note {
  color: var(--warning-ink);
}

.tile--bad .tile__value strong,
.tile--bad .tile__note {
  color: var(--danger-ink);
}

.tile--muted .tile__value strong,
.tile--muted .tile__note {
  color: var(--ink-3);
}
</style>
