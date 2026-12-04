<script setup lang="ts">
import { icon } from '../../../composables/icons'
import { useTwinStore } from '../../../stores/twin'

const twin = useTwinStore()
const tone = { 待处理: 'status-tag--fault', 处理中: 'status-tag--maint', 待复核: 'status-tag--info' } as Record<string, string>
</script>

<template>
  <section class="module" aria-labelledby="ex-title">
    <h2 id="ex-title" class="module__title">异常处理</h2>
    <div class="card ex">
      <table v-if="twin.exceptionRows.length" class="ex__table">
        <caption class="sr-only">未关闭的异常</caption>
        <thead>
          <tr>
            <th scope="col" class="left">工位</th>
            <th scope="col">类型</th>
            <th scope="col" class="left">描述</th>
            <th scope="col">状态</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="e in twin.exceptionRows" :key="e.id">
            <td class="left">
              <button v-if="e.stationId" type="button" class="ex__link" @click="twin.select(e.stationId)">{{ e.short }}</button>
              <span v-else>—</span>
            </td>
            <td>{{ e.kind }}</td>
            <td class="left ex__desc" :title="e.description">{{ e.description }}<span v-if="e.blocking" class="status-tag status-tag--fault mark">阻断</span></td>
            <td><span class="status-tag" :class="tone[e.status]">{{ e.status }}</span></td>
          </tr>
        </tbody>
      </table>
      <div v-else class="ex__empty">
        <img v-if="icon('solid', 'health')" :src="icon('solid', 'health')" alt="" />
        <p>没有未关闭异常</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.ex {
  padding: var(--sp-2) var(--sp-3);
  max-height: 200px;
  overflow: auto;
}

.ex__table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--fs-aux);
}

.ex__table th,
.ex__table td {
  padding: var(--sp-2) var(--sp-1);
  text-align: center;
  white-space: nowrap;
  border-bottom: 1px solid var(--line);
}

.ex__table th {
  position: sticky;
  top: 0;
  background: var(--bg);
  color: var(--ink-2);
  font-weight: 600;
}

.ex__table tbody tr:last-child td {
  border-bottom: 0;
}

.left {
  text-align: left !important;
}

.ex__desc {
  max-width: 130px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mark {
  margin-left: var(--sp-1);
  height: 20px;
}

.ex__link {
  padding: 4px 0;
  background: none;
  border: 0;
  color: var(--action-press);
  text-decoration: underline;
  text-decoration-color: var(--action-edge);
  text-underline-offset: 3px;
}

.ex__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--sp-1);
  padding: var(--sp-3) 0;
  color: var(--ink-2);
}

.ex__empty img {
  width: 40px;
  height: 40px;
}

.ex__empty p {
  margin: 0;
}
</style>
