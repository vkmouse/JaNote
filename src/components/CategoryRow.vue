<script setup lang="ts">
import CategoryIcon from "./CategoryIcon.vue";
import type { Category } from "../types";

defineProps<{
  category: Category;
  /** 排序頁用：被選中、要移動的那一列 */
  selected?: boolean;
}>();
</script>

<template>
  <div :class="['category-row', { 'category-row--selected': selected }]">
    <CategoryIcon
      :category-name="category.name"
      :icon="category.icon"
      :color="category.color"
      color-mode="category"
    />
    <span class="category-name">{{ category.name }}</span>
    <!-- 名稱後面的附加內容（例如不可刪除的鎖頭） -->
    <slot />
  </div>
</template>

<style scoped>
.category-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background: var(--bg-page);
}

.category-row--selected {
  background: var(--bg-active);
}

.category-name {
  flex: 1;
  min-width: 0;
  font-size: 16px;
  font-weight: 500;
  color: var(--text-primary);
  word-break: break-word;
}
</style>
