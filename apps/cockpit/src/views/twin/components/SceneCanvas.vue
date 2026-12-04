<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { engineRef } from '../../../composables/engine'
import { TwinEngine } from '../../../three/engine'
import type { WorldState } from '../../../three/twin'
import { useMesStore } from '../../../stores/mes'
import { useTwinStore } from '../../../stores/twin'

const twin = useTwinStore()
const mes = useMesStore()
const canvas = ref<HTMLCanvasElement>()
const webglFailed = ref(false)
let engine: TwinEngine | null = null
let ro: ResizeObserver | null = null

/* 三维场景的输入全部由业务记录推出：工位状态、整机位置与阶段、流转路线、大屏上的数字 */
const worldState = computed<WorldState>(() => ({
  statuses: twin.statuses,
  selectedId: twin.selectedId,
  hoverId: twin.hoverId,
  highlight: twin.highlight,
  machines: twin.machines.map((x) => ({ stationId: x.stationId, woId: x.woId, stage: x.stage })),
  flow: twin.flow ? { woId: twin.flow.woId, legs: twin.flow.legs } : null,
  screen: {
    kpis: twin.kpis.map((k) => ({ label: k.label, value: k.value })),
    bars: mes.data.workOrders.filter((w) => w.status !== '草稿').map((w) => {
      const p = mes.rules.progress(w)
      return p.total ? p.done / p.total : 0
    }),
  },
}))

/* 取景要避开面板卡片和模块标题，每次布局变化都重新量一遍 */
const OBSTACLES = '.twin .card, .twin .twin-top, .twin .module__title'
const observed = new WeakSet<Element>()
let pending = 0

function measure() {
  cancelAnimationFrame(pending)
  pending = requestAnimationFrame(() => {
    const el = canvas.value
    if (!el || !engine) return
    const host = el.getBoundingClientRect()
    const nodes = [...document.querySelectorAll(OBSTACLES)]
    nodes.forEach((n) => {
      if (!observed.has(n)) {
        observed.add(n)
        ro?.observe(n)
      }
    })
    const obstacles = nodes.map((n) => {
      const r = n.getBoundingClientRect()
      return { x: r.left - host.left, y: r.top - host.top, w: r.width, h: r.height }
    })
    const top = document.querySelector('.twin .twin-top')?.getBoundingClientRect()
    engine.labelBox = window.innerWidth < 1000 ? { w: 156, h: 36, gap: 34 } : { w: 144, h: 68, gap: 34 }
    engine.labelTop = Math.max(8, top ? top.bottom - host.top + 8 : 8)
    engine.resize(host.width, host.height, obstacles)
  })
}

onMounted(() => {
  if (!canvas.value) return
  try {
    engine = new TwinEngine(canvas.value, worldState.value, mes.data.workstations.map((s) => ({ id: s.id, pos: s.pos })))
  } catch {
    webglFailed.value = true
    return
  }
  engineRef.value = engine
  if (import.meta.env.DEV) (window as unknown as { __twin?: TwinEngine }).__twin = engine
  engine.onSelect = (id) => twin.select(id)
  engine.onHover = (id) => (twin.hoverId = id)
  ro = new ResizeObserver(measure)
  ro.observe(canvas.value)
  measure()
})

watch(worldState, (s) => engine?.setState(s))
watch(
  () => twin.selectedId,
  (id) => engine?.focusStation(id),
)
// 异常行数变化会改变右栏卡片高度，工单清单随条件变化同理
watch(
  () => [twin.exceptionRows.length, twin.woRows.length, twin.selected.conditions.length, twin.timeline.length],
  () => nextTick(measure),
)

onBeforeUnmount(() => {
  cancelAnimationFrame(pending)
  ro?.disconnect()
  engine?.dispose()
  engine = null
  engineRef.value = null
})
</script>

<template>
  <canvas ref="canvas" class="scene-canvas" tabindex="0" role="application" aria-label="装配车间三维场景。方向键转动视角，加号和减号缩放，数字零回到总览" />
  <p v-if="webglFailed" class="scene-fail" role="alert">当前浏览器无法显示三维场景，右侧面板仍可查看工位数据</p>
</template>

<style scoped>
.scene-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  cursor: grab;
  touch-action: none;
  outline-offset: -4px;
}

.scene-canvas:active {
  cursor: grabbing;
}

.scene-fail {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  margin: 0;
  color: var(--ink-2);
}
</style>
