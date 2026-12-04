<script setup lang="ts">
import { ElSegmented } from 'element-plus'
import { onBeforeUnmount, onMounted, ref } from 'vue'
import ConditionPanel from './components/ConditionPanel.vue'
import DevicePanel from './components/DevicePanel.vue'
import ExceptionPanel from './components/ExceptionPanel.vue'
import HotspotLayer from './components/HotspotLayer.vue'
import SceneCanvas from './components/SceneCanvas.vue'
import StepRail from './components/StepRail.vue'
import TracePanel from './components/TracePanel.vue'
import TwinTopBar from './components/TwinTopBar.vue'
import WorkOrderPanel from './components/WorkOrderPanel.vue'

/* 窄于 1000 像素时改成单列：场景在上，下面用分段切换设备、工序、工单和追溯，每次只显示一块 */
const mq = window.matchMedia('(max-width: 999px)')
const stacked = ref(mq.matches)
const onMq = () => (stacked.value = mq.matches)
onMounted(() => mq.addEventListener('change', onMq))
onBeforeUnmount(() => mq.removeEventListener('change', onMq))

const panel = ref('device')
const panels = [
  { label: '设备', value: 'device' },
  { label: '工序', value: 'step' },
  { label: '工单', value: 'order' },
  { label: '追溯', value: 'trace' },
]
const show = (name: string) => !stacked.value || panel.value === name
</script>

<template>
  <div class="twin" :class="{ 'is-stacked': stacked }">
    <TwinTopBar />

    <div class="scene">
      <SceneCanvas />
      <HotspotLayer />
    </div>

    <div class="stage" aria-hidden="true" />

    <aside v-if="show('step')" class="area-left"><StepRail /></aside>

    <ElSegmented v-if="stacked" v-model="panel" class="panel-tabs" :options="panels" block aria-label="面板切换" />

    <section v-if="show('order') || show('trace')" class="area-bottom" aria-label="工单与追溯">
      <WorkOrderPanel v-if="show('order')" />
      <ConditionPanel v-if="show('order') || !stacked" />
      <TracePanel v-if="show('trace')" />
    </section>

    <aside v-if="show('device')" class="area-right">
      <DevicePanel />
      <ExceptionPanel />
    </aside>
  </div>
</template>

<style scoped>
.twin {
  position: absolute;
  inset: 0;
  display: grid;
  grid-template-columns: 224px minmax(0, 1fr) 352px;
  grid-template-rows: auto minmax(0, 1fr) auto;
  grid-template-areas:
    'top top top'
    'left stage right'
    'bottom bottom right';
  column-gap: var(--sp-4);
  row-gap: var(--sp-4);
  padding: 0 var(--sp-6) var(--sp-6);
  background: linear-gradient(to bottom, var(--scene-top), var(--scene-bottom));
  overflow: hidden;
}

.scene {
  position: absolute;
  inset: 0;
  z-index: 0;
}

.stage {
  grid-area: stage;
  pointer-events: none;
}

/* 面板容器本身不挡鼠标，只有卡片接收事件，空隙处仍能转动场景 */
.area-left,
.area-bottom,
.area-right {
  position: relative;
  z-index: 1;
  min-height: 0;
  pointer-events: none;
}

.area-left {
  grid-area: left;
  display: flex;
  flex-direction: column;
}

.area-bottom {
  grid-area: bottom;
  display: grid;
  grid-template-columns: 1.15fr 1fr 1.15fr;
  gap: var(--sp-4);
  align-items: stretch;
  height: 224px;
}

.area-bottom > * {
  min-width: 0;
  min-height: 0;
}

.area-bottom :deep(.module) {
  height: 100%;
}

.area-bottom :deep(.card) {
  flex: 1;
}

.area-right {
  grid-area: right;
  display: flex;
  flex-direction: column;
  gap: var(--sp-4);
  overflow: auto;
  scrollbar-gutter: stable;
}

/* 1366 宽的屏幕：两侧栏收窄，场景保留 700 像素以上 */
@media (max-width: 1439px) {
  .twin {
    grid-template-columns: 196px minmax(0, 1fr) 316px;
    padding-inline: var(--sp-4);
    column-gap: var(--sp-3);
  }
}

@media (max-height: 819px) {
  .area-bottom {
    height: 196px;
  }

  .twin {
    row-gap: var(--sp-3);
    padding-bottom: var(--sp-4);
  }
}

/* 单列：场景占上半屏，面板用分段切换 */
.is-stacked {
  position: static;
  display: flex;
  flex-direction: column;
  gap: 0;
  padding: 0;
  overflow-y: auto;
  min-height: 100%;
}

.is-stacked .scene {
  position: relative;
  inset: auto;
  flex: none;
  height: 52vh;
  min-height: 300px;
  order: 2;
}

.is-stacked .stage {
  display: none;
}

.is-stacked :deep(.twin-top) {
  order: 1;
}

.is-stacked .panel-tabs {
  order: 3;
  margin: var(--sp-3) var(--sp-4);
}

.is-stacked .area-left,
.is-stacked .area-bottom,
.is-stacked .area-right {
  order: 4;
  padding: 0 var(--sp-4) var(--sp-4);
  height: auto;
}

.is-stacked .area-bottom {
  display: flex;
  flex-direction: column;
}

.is-stacked .area-right {
  overflow: visible;
}
</style>
