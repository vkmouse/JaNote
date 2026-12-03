<script setup lang="ts">
import { CATEGORY_COLOR_PALETTE } from "../utils/categoryIcons";

defineProps<{
  /** 選中的色碼；尚未選擇時為空字串 */
  modelValue: string;
}>();

const emit = defineEmits<{ "update:modelValue": [value: string] }>();
</script>

<template>
  <div class="color-picker">
    <button
      v-for="color in CATEGORY_COLOR_PALETTE"
      :key="color"
      type="button"
      :class="['color-option', { selected: modelValue === color }]"
      @click="emit('update:modelValue', color)"
    >
      <span class="color-swatch" :style="{ backgroundColor: color }"></span>
    </button>
  </div>
</template>

<style scoped>
.color-picker {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 6px;
}

.color-option {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px 0;
  border: 2px solid transparent;
  border-radius: 12px;
  background: transparent;
  cursor: pointer;
}

/* 選中樣式與 CategoryIconPicker、CategoryGrid 一致：底色、邊框與右下圓點 */
.color-option.selected {
  background: var(--bg-active);
  border-color: var(--border-primary);
}

.color-swatch {
  position: relative;
  width: 28px;
  height: 28px;
  border-radius: 50%;
}

.color-option.selected .color-swatch::after {
  content: "";
  position: absolute;
  bottom: -2px;
  right: -2px;
  width: 8px;
  height: 8px;
  background: var(--border-primary);
  border-radius: 50%;
  border: 1.5px solid var(--bg-page);
}
</style>
