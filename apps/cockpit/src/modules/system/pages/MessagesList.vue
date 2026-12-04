<script setup lang="ts">
import { ElMessage } from 'element-plus'
import { computed, ref } from 'vue'
import ListPage from '../../../framework/ListPage.vue'
import type { Column, ListConfig } from '../../../framework/types'
import { useMesStore } from '../../../stores/mes'
import { deriveMessages, MSG_CATEGORIES, readIds, writeIds } from '../data'

/*
 * 消息中心：消息由规则派生，不单独存储；已读状态存浏览器本地存储。
 * 标为已读先写入并读回，失败时回滚状态并给出原因。
 */
const mes = useMesStore()
const read = ref<string[]>(readIds())

const messages = computed(() => deriveMessages({ data: mes.data, rules: mes.rules, today: mes.today }))
const rows = computed(() => messages.value.map((m) => ({ ...m, state: read.value.includes(m.id) ? '已读' : '未读' })))
type Row = (typeof rows.value)[number]
const unread = computed(() => rows.value.filter((r) => r.state === '未读').length)

function mark(ids: string[]) {
  const before = read.value
  const err = writeIds([...before, ...ids])
  if (err) {
    // 状态不变，提示原因
    ElMessage.error(`标为已读失败，${err}`)
    return
  }
  read.value = readIds()
}
const markOne = (r: Row) => mark([r.id])
const markAll = () => mark(rows.value.filter((r) => r.state === '未读').map((r) => r.id))

const columns: Column<Row>[] = [
  { key: 'state', label: '状态', kind: 'tag', width: 80, tones: { 未读: 'info', 已读: 'idle' } },
  { key: 'category', label: '类别', kind: 'tag', width: 110, tones: { 逾期预警: 'fault', 异常待处理: 'maint', 缺料提醒: 'maint', 待检验提醒: 'info' } },
  { key: 'title', label: '消息', width: 240 },
  { key: 'content', label: '内容', width: 300 },
  { key: 'at', label: '时间', sortable: true, width: 140 },
  { key: 'entry', label: '关联入口', kind: 'link', width: 110, to: (r) => r.to },
]

const config = computed<ListConfig<Row>>(() => ({
  id: 'system-messages',
  title: '消息',
  rows: rows.value,
  rowKey: 'id',
  columns,
  statusKey: 'state',
  statusOrder: ['未读', '已读'],
  searchKeys: ['title', 'content', 'category'],
  searchPlaceholder: '搜消息内容',
  filters: [{ key: 'category', label: '类别', options: MSG_CATEGORIES }],
  rowActions: [{ label: '标为已读', run: markOne, show: (r) => r.state === '未读' }],
  defaultSort: { key: 'at', dir: 'desc' },
  emptyText: '消息暂无数据',
}))
</script>

<template>
  <ListPage :config="config">
    <template #tools>
      <button class="all" type="button" :disabled="!unread" @click="markAll">全部标为已读</button>
    </template>
  </ListPage>
</template>

<style scoped>
.all {
  height: 40px;
  padding: 0 var(--sp-3);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--r-2);
  font-size: var(--fs-aux);
  white-space: nowrap;
}

.all:hover:not(:disabled) {
  background: var(--action-tint);
  border-color: var(--action-edge);
}

.all:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>
