<script setup lang="ts">
import { ElOption, ElSelect, ElTooltip } from 'element-plus'
import { computed, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import mark from '../assets/mark.svg'
import { icon } from '../composables/icons'
import { locate, NAV } from '../nav/nav'
import { ROLES, useMesStore, type Role } from '../stores/mes'

const route = useRoute()
const router = useRouter()
const mes = useMesStore()

const located = computed(() => locate(route.path))
const group = computed(() => located.value?.group ?? NAV[0])
const bleed = computed(() => !!route.meta.bleed)

/* 二级栏收起偏好：普通页默认展开，孪生与大屏这类整页默认收起，用户切换后分别记住 */
const pref = reactive<{ normal: boolean; bleed: boolean }>({ normal: false, bleed: true })
try {
  const saved = JSON.parse(localStorage.getItem('shell.collapsed') ?? 'null')
  if (saved) Object.assign(pref, saved)
} catch {
  /* 没有保存的偏好 */
}
const collapsed = computed(() => (bleed.value ? pref.bleed : pref.normal))
const showSub = computed(() => group.value.items.length > 1 && !collapsed.value)
function toggleCollapse() {
  pref[bleed.value ? 'bleed' : 'normal'] = !collapsed.value
  try {
    localStorage.setItem('shell.collapsed', JSON.stringify(pref))
  } catch {
    /* 偏好只是便利，保存失败不影响使用 */
  }
}

const crumbs = computed(() => {
  const l = located.value
  if (!l) return []
  const list = l.group.items.length > 1 ? [l.group.label, l.item.label] : [l.item.label]
  if (route.meta.crumb) list.push(String(route.meta.crumb))
  return list
})

const keyword = ref('')
function search() {
  const q = keyword.value.trim()
  if (q) void router.push({ path: '/production/orders', query: { q } })
}
</script>

<template>
  <div class="shell">
    <nav class="rail" aria-label="主导航">
      <img class="rail__mark" :src="mark" alt="" />
      <ul class="rail__list">
        <li v-for="g in NAV" :key="g.key">
          <RouterLink class="rail__item" :class="{ 'is-active': g.key === group.key }" :to="g.items[0].path" :aria-current="g.key === group.key ? 'page' : undefined">
            <img v-if="icon('nav', g.icon)" :src="icon('nav', g.icon)" alt="" />
            <span>{{ g.label }}</span>
          </RouterLink>
        </li>
      </ul>
    </nav>

    <aside v-if="showSub" class="subnav" :aria-label="`${group.label}菜单`">
      <ul>
        <li v-for="it in group.items" :key="it.path">
          <RouterLink class="subnav__item" :class="{ 'is-active': located?.item.path === it.path }" :to="it.path">{{ it.label }}</RouterLink>
        </li>
      </ul>
    </aside>

    <div class="main">
      <header class="topbar">
        <ElTooltip v-if="group.items.length > 1" :content="collapsed ? '展开二级菜单' : '收起二级菜单'" placement="bottom">
          <button class="topbar__btn" type="button" :aria-label="collapsed ? '展开二级菜单' : '收起二级菜单'" :aria-pressed="!collapsed" @click="toggleCollapse">
            <img v-if="icon('nav', collapsed ? 'expand' : 'collapse')" :src="icon('nav', collapsed ? 'expand' : 'collapse')" alt="" />
            <span v-else>{{ collapsed ? '展开' : '收起' }}</span>
          </button>
        </ElTooltip>
        <nav class="crumbs" aria-label="当前位置">
          <template v-for="(c, i) in crumbs" :key="i">
            <span v-if="i" class="crumbs__sep" aria-hidden="true">/</span>
            <span :class="{ 'is-current': i === crumbs.length - 1 }">{{ c }}</span>
          </template>
        </nav>
        <form class="search" role="search" @submit.prevent="search">
          <img v-if="icon('nav', 'search')" :src="icon('nav', 'search')" alt="" />
          <input v-model="keyword" type="search" aria-label="搜索工单号或整机编号" placeholder="搜索工单号或整机编号" />
        </form>
        <ElTooltip content="消息中心" placement="bottom">
          <RouterLink class="topbar__btn" to="/system/messages" aria-label="消息中心"><img v-if="icon('nav', 'message')" :src="icon('nav', 'message')" alt="" /><span v-else>消息</span></RouterLink>
        </ElTooltip>
        <label class="role">
          <span>当前角色</span>
          <ElSelect :model-value="mes.role" size="small" class="role__select" aria-label="选择当前角色" @update:model-value="(v: string) => mes.setRole(v as Role)">
            <ElOption v-for="r in ROLES" :key="r" :value="r" :label="r" />
          </ElSelect>
        </label>
      </header>
      <main class="content" :class="{ 'is-bleed': bleed }">
        <RouterView />
      </main>
    </div>
  </div>
</template>

<style scoped>
.shell {
  display: flex;
  height: 100%;
  background: var(--bg);
}

.rail {
  flex: none;
  width: 88px;
  display: flex;
  flex-direction: column;
  align-items: center;
  background: var(--surface);
  border-right: 1px solid var(--line);
  padding: var(--sp-3) 0;
  min-height: 0;
}

.rail__mark {
  width: 36px;
  height: 36px;
  border-radius: var(--r-2);
  margin-bottom: var(--sp-3);
}

.rail__list {
  list-style: none;
  margin: 0;
  padding: 0 var(--sp-2);
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: var(--sp-1);
  overflow-y: auto;
  min-height: 0;
  scrollbar-width: thin;
}

.rail__item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: var(--sp-2) 0;
  border-radius: var(--r-3);
  color: var(--ink-2);
  text-decoration: none;
  font-size: var(--fs-aux);
  line-height: 1.3;
  white-space: nowrap;
  transition: background var(--t-fast) var(--ease);
}

.rail__item img {
  width: 28px;
  height: 28px;
}

.rail__item:hover {
  background: var(--zone);
}

.rail__item.is-active {
  background: var(--action-tint);
  color: var(--action-press);
  font-weight: 600;
  box-shadow: inset 0 0 0 1px var(--action-edge);
}

.subnav {
  flex: none;
  width: 176px;
  background: var(--surface);
  border-right: 1px solid var(--line);
  padding: var(--sp-4) var(--sp-3);
  overflow-y: auto;
}

.subnav ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--sp-1);
}

.subnav__item {
  display: block;
  padding: 10px var(--sp-3);
  border-radius: var(--r-2);
  color: var(--ink);
  text-decoration: none;
  font-size: var(--fs-body);
  white-space: nowrap;
}

.subnav__item:hover {
  background: var(--zone);
}

.subnav__item.is-active {
  background: var(--action-tint);
  color: var(--action-press);
  font-weight: 600;
}

.main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.topbar {
  flex: none;
  height: 56px;
  display: flex;
  align-items: center;
  gap: var(--sp-3);
  padding: 0 var(--sp-6);
  background: var(--surface);
  border-bottom: 1px solid var(--line);
}

.topbar__btn {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--r-2);
  padding: 0;
}

.topbar__btn:hover {
  background: var(--action-tint);
  border-color: var(--action-edge);
}

.topbar__btn img {
  width: 22px;
  height: 22px;
}

.crumbs {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  font-size: var(--fs-body);
  color: var(--ink-2);
  white-space: nowrap;
}

.crumbs__sep {
  color: var(--ink-3);
}

.crumbs .is-current {
  color: var(--ink);
  font-weight: 600;
}

.search {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  width: 280px;
  height: 36px;
  padding: 0 var(--sp-3);
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--bg);
}

.search img {
  width: 18px;
  height: 18px;
}

.search input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  font-size: var(--fs-aux);
}

.search:focus-within {
  border-color: var(--ink-2);
}

.role {
  display: flex;
  align-items: center;
  gap: var(--sp-2);
  font-size: var(--fs-aux);
  color: var(--ink-2);
  white-space: nowrap;
}

.role__select {
  width: 112px;
}

.content {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: var(--sp-4) var(--sp-6) var(--sp-6);
}

.content.is-bleed {
  padding: 0;
  overflow: hidden;
  position: relative;
}

@media (max-width: 1279px) {
  .search {
    width: 200px;
  }

  .topbar {
    padding: 0 var(--sp-4);
  }
}

@media (max-width: 999px) {
  .rail {
    width: 72px;
  }

  .rail__item {
    font-size: var(--fs-mini);
  }

  .subnav {
    display: none;
  }

  .search {
    display: none;
  }
}
</style>
