<script setup lang="ts">
import type { EntryType } from "../types";

withDefaults(
  defineProps<{
    modelValue: EntryType;
    /** 停用切換（排序中一次只排一個類型） */
    disabled?: boolean;
  }>(),
  { disabled: false },
);

const emit = defineEmits<{ "update:modelValue": [value: EntryType] }>();

const options: { value: EntryType; label: string }[] = [
  { value: "EXPENSE", label: "支出" },
  { value: "INCOME", label: "收入" },
  { value: "ASSET", label: "資產" },
];
</script>

<template>
  <div :class="['type-tabs', { 'type-tabs--disabled': disabled }]">
    <button
      v-for="option in options"
      :key="option.value"
      :class="[
        'tab-btn',
        `tab-btn--${option.value.toLowerCase()}`,
        { active: modelValue === option.value },
      ]"
      :disabled="disabled"
      @click="emit('update:modelValue', option.value)"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<style scoped>
.type-tabs {
  display: flex;
  gap: 2px;
  border: 2px solid var(--border-primary);
  border-radius: 20px;
  padding: 2px;
  background: var(--bg-page);
}

.type-tabs--disabled {
  opacity: 0.5;
}

.tab-btn {
  flex: 1;
  padding: 4px 14px;
  border: none;
  border-radius: 16px;
  background: transparent;
  color: var(--text-primary);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  min-width: 38px;
}

.tab-btn:disabled {
  cursor: default;
}

.tab-btn--expense.active {
  background: var(--janote-expense);
  color: var(--text-on-expense);
}

.tab-btn--income.active {
  background: var(--janote-income);
  color: var(--text-light);
}

.tab-btn--asset.active {
  background: var(--bg-active);
  color: var(--text-primary);
}
</style>
