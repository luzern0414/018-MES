<script setup lang="ts">
import { ElSegmented, ElTooltip } from 'element-plus'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { engineRef } from '../../../composables/engine'
import { icon } from '../../../composables/icons'
import { useMesStore } from '../../../stores/mes'
import { useTwinStore } from '../../../stores/twin'

const twin = useTwinStore()
const mes = useMesStore()

const tabs = [
  { label: '总览', value: 'overview' },
  { label: '工序', value: 'process' },
  { label: '物料', value: 'material' },
  { label: '质量', value: 'quality' },
]

/* 巡航：每隔几秒切到下一个工位，镜头随之飞过去 */
let timer = 0
watch(
  () => twin.cruise,
  (on) => {
    window.clearInterval(timer)
    if (!on) return
    timer = window.setInterval(() => {
      const ids = mes.data.workstations.map((s) => s.id)
      const i = ids.indexOf(twin.selectedId)
      twin.select(ids[(i + 1) % ids.length], true)
    }, 6000)
  },
)

const fullscreen = ref(false)
const onFs = () => (fullscreen.value = !!document.fullscreenElement)
onMounted(() => document.addEventListener('fullscreenchange', onFs))
onBeforeUnmount(() => {
  window.clearInterval(timer)
  document.removeEventListener('fullscreenchange', onFs)
})
function toggleFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen()
  else void document.documentElement.requestFullscreen?.()
}

const tools = [
  { key: 'reset', label: '重置视角', icon: () => icon('line', 'reset-view'), run: () => engineRef.value?.resetView() },
  { key: 'in', label: '放大', icon: () => icon('line', 'zoom-in'), run: () => engineRef.value?.zoomBy(0.85) },
  { key: 'out', label: '缩小', icon: () => icon('line', 'zoom-out'), run: () => engineRef.value?.zoomBy(1.18) },
]
</script>

<template>
  <header class="twin-top">
    <ElSegmented v-model="twin.tab" class="twin-top__tabs" :options="tabs" aria-label="视图切换" />

    <ul class="kpis" aria-label="生产总览">
      <li v-for="k in twin.kpis" :key="k.key">
        <ElTooltip :content="k.hint" placement="bottom">
          <button class="kpi" :class="{ 'is-on': twin.filter === k.key }" type="button" :aria-pressed="twin.filter === k.key" @click="twin.toggleFilter(k.key)">
            <span class="kpi__label">{{ k.label }}</span>
            <span class="kpi__value"><strong>{{ k.value }}</strong><span>{{ k.unit }}</span></span>
          </button>
        </ElTooltip>
      </li>
    </ul>

    <div class="tools" role="toolbar" aria-label="视角工具">
      <ElTooltip v-for="t in tools" :key="t.key" :content="t.label" placement="bottom">
        <button class="tool" type="button" :aria-label="t.label" @click="t.run()">
          <img v-if="t.icon()" :src="t.icon()" alt="" />
          <span v-else>{{ t.label }}</span>
        </button>
      </ElTooltip>
      <ElTooltip :content="twin.cruise ? '停止巡航' : '开始巡航'" placement="bottom">
        <button class="tool" :class="{ 'is-on': twin.cruise }" type="button" :aria-label="twin.cruise ? '停止巡航' : '开始巡航'" :aria-pressed="twin.cruise" @click="twin.cruise = !twin.cruise">
          <img v-if="icon('line', twin.cruise ? 'cruise-pause' : 'cruise-play')" :src="icon('line', twin.cruise ? 'cruise-pause' : 'cruise-play')" alt="" />
          <span v-else>巡航</span>
        </button>
      </ElTooltip>
      <ElTooltip :content="fullscreen ? '退出全屏' : '全屏显示'" placement="bottom">
        <button class="tool" type="button" :aria-label="fullscreen ? '退出全屏' : '全屏显示'" @click="toggleFullscreen">
          <img v-if="icon('line', fullscreen ? 'exit-fullscreen' : 'fullscreen')" :src="icon('line', fullscreen ? 'exit-fullscreen' : 'fullscreen')" alt="" />
          <span v-else>全屏</span>
        </button>
      </ElTooltip>
    </div>
  </header>
</template>

<style scoped>
/* 顶部平面构图：不用卡片，底色从白色渐隐到场景 */
.twin-top {
  grid-area: top;
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: var(--sp-6);
  padding: var(--sp-4) var(--sp-6) var(--sp-5);
  background: linear-gradient(to bottom, rgb(255 255 255 / 0.96), rgb(255 255 255 / 0.78) 70%, rgb(255 255 255 / 0));
  pointer-events: none;
}

.twin-top > * {
  pointer-events: auto;
}

.twin-top__tabs {
  --el-segmented-item-selected-color: #fff;
  --el-segmented-item-selected-bg-color: var(--action);
  --el-segmented-bg-color: var(--zone);
  font-size: var(--fs-body);
}

.kpis {
  display: flex;
  gap: var(--sp-2);
  margin: 0 0 0 auto;
  padding: 0;
  list-style: none;
}

.kpi {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 92px;
  padding: var(--sp-1) var(--sp-3);
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--r-2);
  line-height: 1.25;
}

.kpi:hover {
  background: var(--action-tint);
}

.kpi.is-on {
  background: var(--action-tint);
  border-color: var(--action);
}

.kpi__label {
  font-size: var(--fs-aux);
  color: var(--ink-2);
  white-space: nowrap;
}

.kpi__value {
  display: flex;
  align-items: baseline;
  gap: var(--sp-1);
  margin-top: 2px;
}

.kpi__value strong {
  font-size: 28px;
  font-weight: 700;
  color: var(--ink);
}

.kpi__value span {
  font-size: var(--fs-aux);
  color: var(--ink-2);
}

.tools {
  display: flex;
  gap: var(--sp-1);
  padding-left: var(--sp-4);
  border-left: 1px solid var(--line);
}

.tool {
  display: grid;
  place-items: center;
  min-width: 44px;
  height: 44px;
  padding: 0 var(--sp-2);
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--r-2);
  font-size: var(--fs-aux);
  color: var(--ink);
}

.tool:hover {
  background: var(--action-tint);
  border-color: var(--action-edge);
}

.tool.is-on {
  background: var(--action-tint);
  border-color: var(--action);
}

.tool img {
  width: 24px;
  height: 24px;
}

@media (max-width: 1279px) {
  .twin-top {
    gap: var(--sp-3);
    padding-inline: var(--sp-4);
  }

  .kpi {
    min-width: 72px;
    padding-inline: var(--sp-2);
  }
}

@media (max-width: 999px) {
  .twin-top {
    flex-wrap: wrap;
    background: #fff;
    border-bottom: 1px solid var(--line);
  }

  .kpis {
    order: 3;
    width: 100%;
    margin: 0;
    justify-content: space-between;
  }

  .tools {
    margin-left: auto;
    border-left: 0;
    padding-left: 0;
  }
}
</style>
