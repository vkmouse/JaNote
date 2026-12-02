<script setup lang="ts">
import { CATEGORY_ICON_KEYS, categoryIconMap } from "../utils/categoryIcons";

defineProps<{
  /** 選中的 icon key；尚未選擇時為空字串 */
  modelValue: string;
}>();

const emit = defineEmits<{ "update:modelValue": [value: string] }>();
</script>

<template>
  <div class="icon-picker">
    <button
      v-for="key in CATEGORY_ICON_KEYS"
      :key="key"
      type="button"
      :class="['icon-option', { selected: modelValue === key }]"
      @click="emit('update:modelValue', key)"
    >
      <span class="icon-glyph" v-html="categoryIconMap[key]"></span>
    </button>
  </div>
</template>

<style scoped>
.icon-picker {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 6px;
}

.icon-option {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px 0;
  border: none;
  border-radius: 12px;
  background: transparent;
  cursor: pointer;
}

.icon-option.selected {
  background: var(--bg-active);
}

.icon-glyph {
  display: flex;
  width: 28px;
  height: 28px;
}

/* 選擇器內的圖示一律用中性色，選好的顏色只在預覽區組合顯示 */
.icon-glyph :deep(svg) {
  width: 28px;
  height: 28px;
  color: var(--text-primary);
}
</style>
