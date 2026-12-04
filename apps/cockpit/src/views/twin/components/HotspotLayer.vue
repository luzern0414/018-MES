<script setup lang="ts">
import { computed, onBeforeUnmount, watch } from 'vue'
import { engineRef } from '../../../composables/engine'
import type { ScreenPoint } from '../../../three/engine'
import { STATUS_CLASS, useTwinStore } from '../../../stores/twin'

const twin = useTwinStore()

interface Item {
  id: string
  name: string
  status: string
  statusClass: string
  line: string
  alert: string
  progress?: number
  dim: boolean
}

/* 标注内容随视图切换：总览看状态与整机，工序看当前工序与进度，物料看缺料，质量看检验与异常 */
const items = computed<Item[]>(() =>
  twin.stations.map((s) => {
    let line = ''
    let progress: number | undefined
    switch (twin.tab) {
      case 'process':
        line = s.op ? `第${s.op.stepNo}道 ${s.op.name}` : '无任务'
        progress = s.progress && s.progress.total ? s.progress.done / s.progress.total : undefined
        break
      case 'material':
        line = !s.op ? '无任务' : s.occState === '等待检验' ? '物料已齐' : s.missing.length ? `缺 ${s.missing.join('、')}` : '物料齐套'
        break
      case 'quality':
        line = s.inspection ? `检验 ${s.inspection}` : '检验 —'
        break
      default:
        line = s.machineNo ?? (s.wo ? '计划占用' : '无任务')
    }
    return {
      id: s.station.id,
      name: s.station.name,
      status: s.status,
      statusClass: STATUS_CLASS[s.status],
      line,
      alert: s.exceptions.length ? `异常 ${s.exceptions.length}` : '',
      progress,
      dim: !!twin.filter && !twin.highlight.includes(s.station.id),
    }
  }),
)

const els = new Map<string, HTMLElement>()
const lifts = new Map<string, { lift: number; dx: number }>()
const bind = (key: string, el: unknown) => {
  if (el) els.set(key, el as HTMLElement)
  else els.delete(key)
}

const pt: ScreenPoint = { x: 0, y: 0, visible: false }
const overlaps = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) => a.x < b.x + b.w + 4 && a.x + a.w + 4 > b.x && a.y < b.y + b.h + 4 && a.y + a.h + 4 > b.y
let off: (() => void) | undefined

watch(
  engineRef,
  (engine) => {
    off?.()
    if (!engine) return
    off = engine.onFrame(() => {
      const list: Array<{ el: HTMLElement; card: HTMLElement | null; x: number; y: number; visible: boolean }> = []
      for (const [key, el] of els) {
        const anchor = engine.world.stations[key]?.anchor
        if (!anchor) continue
        engine.project(anchor, pt)
        list.push({ el, card: el.querySelector<HTMLElement>('.hotspot__card'), x: pt.x, y: pt.y, visible: pt.visible })
      }
      // 先读尺寸再写样式，避免来回触发布局
      const boxes = list.map((e) => ({ w: e.card?.offsetWidth ?? 0, h: e.card?.offsetHeight ?? 0 }))
      // 选中的标注先占位，其余按从前到后让位：先向上抬，再在引线范围内左右错开
      const order = list.map((_, i) => i).sort((a, b) => (Number(list[b].el.dataset.key === twin.selectedId) - Number(list[a].el.dataset.key === twin.selectedId)) || list[b].y - list[a].y)
      const placed: Array<{ x: number; y: number; w: number; h: number }> = []
      for (const i of order) {
        const e = list[i]
        const b = boxes[i]
        const rect = (lift: number, dx: number) => ({ x: e.x - b.w / 2 + dx, y: e.y - 33 - lift - b.h, w: b.w, h: b.h })
        const span = Math.max(0, b.w / 2 - 16)
        const shifts = [0]
        for (let d = 24; d <= span; d += 24) shifts.push(d, -d)
        // 找到不重叠的位置就用；找不到就取与已放置标注重叠面积最小的位置
        const crowd = (r: { x: number; y: number; w: number; h: number }) => placed.reduce((sum, p) => sum + Math.max(0, Math.min(r.x + r.w, p.x + p.w) - Math.max(r.x, p.x)) * Math.max(0, Math.min(r.y + r.h, p.y + p.h) - Math.max(r.y, p.y)), 0)
        let target = { lift: 0, dx: 0 }
        let best = Infinity
        search: for (let lift = 0; lift <= 168; lift += 12) {
          if (lift > 0 && rect(lift, 0).y <= engine.labelTop) break
          for (const dx of shifts) {
            const r = rect(lift, dx)
            if (!placed.some((p) => overlaps(r, p))) {
              target = { lift, dx }
              break search
            }
            const c = crowd(r)
            if (c < best) {
              best = c
              target = { lift, dx }
            }
          }
        }
        const key = e.el.dataset.key ?? ''
        const prev = lifts.get(key) ?? target
        const ease = (from: number, to: number) => (Math.abs(to - from) < 0.5 ? to : from + (to - from) * 0.18)
        const cur = { lift: ease(prev.lift, target.lift), dx: ease(prev.dx, target.dx) }
        lifts.set(key, cur)
        const r = rect(cur.lift, cur.dx)
        placed.push(r)
        // 被面板卡片遮住一成以上就淡出，仍留在焦点顺序里
        const area = Math.max(1, r.w * r.h)
        const covered = engine.panelRects.reduce((m, o) => {
          const ix = Math.max(0, Math.min(r.x + r.w, o.x + o.w) - Math.max(r.x, o.x))
          const iy = Math.max(0, Math.min(r.y + r.h, o.y + o.h) - Math.max(r.y, o.y))
          return Math.max(m, (ix * iy) / area)
        }, 0)
        e.el.classList.toggle('is-covered', covered > 0.12)
        e.el.style.setProperty('--dx', `${cur.dx.toFixed(1)}px`)
        e.el.style.setProperty('--lift', `${cur.lift.toFixed(1)}px`)
        e.el.style.visibility = e.visible ? 'visible' : 'hidden'
        e.el.style.transform = `translate3d(${e.x.toFixed(1)}px, ${e.y.toFixed(1)}px, 0)`
        e.el.style.zIndex = String(Math.round(e.y))
      }
    })
  },
  { immediate: true },
)
onBeforeUnmount(() => off?.())
</script>

<template>
  <div class="hotspots" aria-label="车间标注">
    <div v-for="it in items" :key="it.id" :ref="(el) => bind(it.id, el)" :data-key="it.id" class="hotspot" :class="{ 'is-selected': it.id === twin.selectedId, 'is-dim': it.dim }">
      <span class="hotspot__dot" aria-hidden="true" />
      <span class="hotspot__line" aria-hidden="true" />
      <button
        class="hotspot__card"
        type="button"
        :aria-pressed="it.id === twin.selectedId"
        @click="twin.select(it.id)"
        @pointerenter="twin.hoverId = it.id"
        @pointerleave="twin.hoverId = null"
        @focus="twin.hoverId = it.id"
        @blur="twin.hoverId = null"
      >
        <span class="hotspot__head">
          <span class="hotspot__name">{{ it.name }}</span>
          <span class="status-tag" :class="it.statusClass">{{ it.status }}</span>
        </span>
        <span class="hotspot__row">
          <span class="hotspot__value">{{ it.line }}</span>
          <span v-if="it.alert" class="status-tag status-tag--maint">{{ it.alert }}</span>
        </span>
        <span v-if="it.progress !== undefined" class="hotspot__bar" aria-hidden="true"><i :style="{ width: `${Math.round(it.progress * 100)}%` }" /></span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.hotspots {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}

.hotspot {
  position: absolute;
  left: 0;
  top: 0;
  width: 0;
  height: 0;
  visibility: hidden;
  transition: opacity var(--t-base) var(--ease);
}

.hotspot.is-covered:not(:focus-within),
.hotspot.is-dim:not(:focus-within) {
  opacity: 0.35;
}

.hotspot.is-covered .hotspot__card {
  pointer-events: none;
}

.hotspot__dot {
  position: absolute;
  left: -5px;
  top: -5px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--action);
  box-shadow: 0 0 0 3px #fff, 0 0 0 4px var(--action-edge);
}

.hotspot__line {
  position: absolute;
  left: -0.5px;
  bottom: 5px;
  width: 1px;
  height: calc(28px + var(--lift, 0px));
  background: var(--action);
  opacity: 0.55;
}

.hotspot__card {
  position: absolute;
  left: 0;
  bottom: calc(33px + var(--lift, 0px));
  transform: translateX(calc(-50% + var(--dx, 0px)));
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px 10px;
  text-align: left;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--r-2);
  box-shadow: var(--shadow-1);
  font-size: var(--fs-aux);
  line-height: 1.4;
  white-space: nowrap;
  pointer-events: auto;
  cursor: pointer;
  transition: border-color var(--t-fast) var(--ease), box-shadow var(--t-fast) var(--ease);
}

.hotspot__card:hover {
  border-color: var(--action-edge);
  box-shadow: var(--shadow-2);
}

.is-selected .hotspot__card {
  border-color: var(--action);
  box-shadow: 0 0 0 1px var(--action), var(--shadow-2);
}

.is-selected .hotspot__dot {
  background: var(--action-press);
}

.hotspot__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sp-2);
}

.hotspot__name {
  font-weight: 600;
  color: var(--ink);
}

.hotspot__row {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  color: var(--ink);
  font-weight: 500;
}

.hotspot__bar {
  display: block;
  height: 4px;
  margin-top: 4px;
  border-radius: 2px;
  background: var(--zone);
  overflow: hidden;
}

.hotspot__bar i {
  display: block;
  height: 100%;
  background: var(--action);
}

/* 小屏只让选中和悬停的标注显示第二行，其余只留名称与状态，避免互相压住 */
@media (max-width: 1439px), (max-height: 819px) {
  .hotspot:not(.is-selected):not(:hover):not(:focus-within) .hotspot__row,
  .hotspot:not(.is-selected):not(:hover):not(:focus-within) .hotspot__bar {
    display: none;
  }
}

@media (max-width: 999px) {
  .hotspot__row,
  .hotspot__bar {
    display: none;
  }
}
</style>
