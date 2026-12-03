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
      <span class="icon-wrapper">
        <span class="icon-glyph" v-html="categoryIconMap[key]"></span>
      </span>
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
  padding: 4px 0;
  border: 2px solid transparent;
  border-radius: 12px;
  background: transparent;
  cursor: pointer;
}

.icon-option.selected {
  background: var(--bg-active);
  border-color: var(--border-primary);
}

.icon-wrapper {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 32px;
}

.icon-option.selected .icon-wrapper::after {
  content: "";
  position: absolute;
  bottom: 0;
  right: 0;
  width: 8px;
  height: 8px;
  background: var(--border-primary);
  border-radius: 50%;
  border: 1.5px solid var(--bg-page);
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
