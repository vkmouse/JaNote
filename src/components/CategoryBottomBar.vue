<template>
  <nav v-show="!drawerOpen" class="category-bottom-bar" aria-label="分類操作">
    <!-- 排序模式：上移、下移、完成 -->
    <div v-if="sorting" class="inner">
      <CapsuleGroup class="sort-capsule">
        <button
          type="button"
          class="capsule-btn capsule-btn--up"
          :disabled="!canMoveUp"
          aria-label="上移"
          @click="emit('move', -1)"
        >
          <span class="capsule-icon" v-html="iconChevronDown"></span>
        </button>
        <div class="capsule-divider" />
        <button
          type="button"
          class="capsule-btn"
          :disabled="!canMoveDown"
          aria-label="下移"
          @click="emit('move', 1)"
        >
          <span class="capsule-icon" v-html="iconChevronDown"></span>
        </button>
        <div class="capsule-divider" />
        <button
          type="button"
          class="capsule-btn add-btn"
          aria-label="完成排序"
          @click="emit('done')"
        >
          <span class="capsule-icon" v-html="iconCheck"></span>
        </button>
      </CapsuleGroup>
    </div>

    <div v-else class="inner">
      <!-- 佔住記帳頁分頁膠囊的寬高，「＋」才會在同一個位置 -->
      <div class="tab-placeholder" aria-hidden="true" />
      <CapsuleGroup>
        <button
          type="button"
          class="capsule-btn add-btn add-btn--large"
          :disabled="addDisabled"
          aria-label="新增分類"
          @click="emit('add')"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
          >
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        </button>
      </CapsuleGroup>
    </div>
  </nav>
</template>

<script setup lang="ts">
import { inject } from "vue";
import type { Ref } from "vue";
import CapsuleGroup from "./CapsuleGroup.vue";
import { iconCheck, iconChevronDown } from "../utils/icons";

withDefaults(
  defineProps<{
    sorting?: boolean;
    canMoveUp?: boolean;
    canMoveDown?: boolean;
    addDisabled?: boolean;
  }>(),
  {
    sorting: false,
    canMoveUp: false,
    canMoveDown: false,
    addDisabled: false,
  },
);

const emit = defineEmits<{
  add: [];
  move: [delta: -1 | 1];
  done: [];
}>();

const drawerOpen = inject<Ref<boolean>>("sideDrawerOpen");
</script>

<style scoped>
.category-bottom-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 1000;
  background: linear-gradient(to bottom, transparent 0%, var(--bg-page) 40%);
  padding-top: 32px;
}

.inner {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 0 16px calc(24px + env(safe-area-inset-bottom));
}

.tab-placeholder {
  flex: 0 1 254px;
  height: 58px;
}

.sort-capsule {
  padding: 4px;
}

.capsule-btn:disabled {
  color: var(--text-disabled);
  cursor: default;
}

.capsule-btn.add-btn--large {
  width: 50px;
  height: 50px;
}

.add-btn:disabled {
  color: #fff;
  opacity: 0.35;
  cursor: not-allowed;
  pointer-events: none;
}

.capsule-icon {
  display: flex;
}

.capsule-icon :deep(svg) {
  width: 22px;
  height: 22px;
}

/* 沒有向上的箭頭 SVG，用向下箭頭靜態旋轉 180 度 */
.capsule-btn--up .capsule-icon {
  transform: rotate(180deg);
}
</style>
