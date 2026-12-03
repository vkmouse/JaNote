<script setup lang="ts">
import { ref, computed, inject, watch } from "vue";
import { listGroupKey } from "../composables/useSharedSwipeContext";
import { iconTrash, iconDefault, iconCopy, iconArrowsUpDown } from "../utils/icons";

const props = withDefaults(
  defineProps<{
    swipeable?: boolean;
    deleteOnly?: boolean;
    copyable?: boolean;
    /** 顯示「排序」按鈕（分類管理用） */
    sortable?: boolean;
    /** 「刪除」按鈕停用（分類管理的「其他」用） */
    deleteDisabled?: boolean;
  }>(),
  {
    swipeable: false,
    deleteOnly: false,
    copyable: false,
    sortable: false,
    deleteDisabled: false,
  }
);

const emit = defineEmits<{
  (e: "delete"): void;
  (e: "edit"): void;
  (e: "copy"): void;
  (e: "sort"): void;
  (e: "item-click"): void;
}>();

// ── Exclusive state via ListGroup ────────────────────────────────────────────
const groupContext = inject(listGroupKey, null);
const itemId = Symbol();

// ── Swipe state ──────────────────────────────────────────────────────────────
const ACTION_WIDTH = 72;
// 按鈕數量：delete 一定有，edit 在 deleteOnly 時隱藏，copy 由 copyable 決定，sort 由 sortable 決定
const actionCount = computed(
  () =>
    (props.deleteOnly ? 1 : 2) +
    (props.copyable ? 1 : 0) +
    (props.sortable ? 1 : 0)
);
const buttonWidth = computed(() => actionCount.value * ACTION_WIDTH);
const DIRECTION_LOCK_THRESHOLD = 8;

const containerRef = ref<HTMLElement>();
const translateX = ref(0);
const isDragging = ref(false);
const isOpen = ref(false);

// Non-reactive drag internals
let directionLocked: "h" | "v" | null = null;
let startX = 0;
let startY = 0;
let startTranslateX = 0;

const contentStyle = computed(() => ({
  transform: `translateX(${translateX.value}px)`,
  transition: isDragging.value
    ? "none"
    : "transform 0.25s cubic-bezier(0.25, 0.46, 0.45, 0.94)",
}));

// ── Touch handlers ────────────────────────────────────────────────────────────
function onTouchStart(e: TouchEvent) {
  const t = e.touches[0];
  if (!t) return;
  startX = t.clientX;
  startY = t.clientY;
  startTranslateX = translateX.value;
  isDragging.value = true;
  directionLocked = null;
}

function onTouchMove(e: TouchEvent) {
  if (!isDragging.value) return;

  const t = e.touches[0];
  if (!t) return;
  const deltaX = t.clientX - startX;
  const deltaY = t.clientY - startY;

  if (directionLocked === "v") return;

  if (directionLocked === null) {
    const absX = Math.abs(deltaX);
    const absY = Math.abs(deltaY);

    if (absX > DIRECTION_LOCK_THRESHOLD && absX > absY) {
      directionLocked = "h";
      groupContext?.setOpen(itemId);
    } else if (absY > DIRECTION_LOCK_THRESHOLD) {
      directionLocked = "v";
      isDragging.value = false;
      return;
    } else {
      return; // not yet determined
    }
  }

  // directionLocked === 'h'
  e.preventDefault();
  const next = startTranslateX + deltaX;
  translateX.value = Math.min(0, Math.max(-buttonWidth.value, next));
}

function onTouchEnd() {
  if (directionLocked !== "h") {
    isDragging.value = false;
    return;
  }

  const containerWidth = containerRef.value?.offsetWidth ?? 360;
  const threshold = containerWidth / 10;
  const dragDelta = translateX.value - startTranslateX; // negative = left, positive = right

  if (!isOpen.value) {
    // Closed → open if dragged left past threshold
    if (translateX.value <= -threshold) {
      translateX.value = -buttonWidth.value;
      isOpen.value = true;
      groupContext?.setOpen(itemId);
    } else {
      translateX.value = 0;
      isOpen.value = false;
    }
  } else {
    // Open → close if dragged right past threshold
    if (dragDelta >= threshold) {
      translateX.value = 0;
      isOpen.value = false;
    } else {
      translateX.value = -buttonWidth.value;
      isOpen.value = true;
    }
  }

  isDragging.value = false;
}

// ── Auto-close when another item opens ───────────────────────────────────────
if (groupContext) {
  watch(
    () => groupContext.openItemId.value,
    (newId) => {
      if (newId !== itemId && isOpen.value) {
        translateX.value = 0;
        isOpen.value = false;
      }
    }
  );
}

// ── Content click → collapse or item-click ───────────────────────────────────
function onContentClick() {
  if (isOpen.value) {
    translateX.value = 0;
    isOpen.value = false;
    groupContext?.closeAll();
  } else {
    emit("item-click");
  }
}

// ── Copy button ──────────────────────────────────────────────────────────────
function onCopyClick() {
  emit("copy");
  translateX.value = 0;
  isOpen.value = false;
  groupContext?.closeAll();
}

// ── Edit button ──────────────────────────────────────────────────────────────
function onEditClick() {
  emit("edit");
  translateX.value = 0;
  isOpen.value = false;
  groupContext?.closeAll();
}

// ── Sort button ──────────────────────────────────────────────────────────────
function onSortClick() {
  emit("sort");
  translateX.value = 0;
  isOpen.value = false;
  groupContext?.closeAll();
}

// ── Delete button ─────────────────────────────────────────────────────────────
function onDeleteClick() {
  if (props.deleteDisabled) return;
  emit("delete");
  translateX.value = 0;
  isOpen.value = false;
  groupContext?.closeAll();
}
</script>

<template>
  <div :class="['list-item', { 'list-item--swipeable': swipeable }]">
    <template v-if="swipeable">
      <div class="swipe-actions" :style="{ width: `${buttonWidth}px` }">
        <div v-if="copyable" class="swipe-action swipe-action--copy" @click.stop="onCopyClick">
          <span v-html="iconCopy" class="action-icon" />
        </div>
        <div v-if="!deleteOnly" class="swipe-action swipe-action--edit" @click.stop="onEditClick">
          <span v-html="iconDefault" class="action-icon" />
        </div>
        <div
          v-if="sortable"
          class="swipe-action swipe-action--sort"
          aria-label="排序"
          @click.stop="onSortClick"
        >
          <span v-html="iconArrowsUpDown" class="action-icon" />
        </div>
        <div
          :class="['swipe-action', 'swipe-action--delete', { 'swipe-action--disabled': deleteDisabled }]"
          @click.stop="onDeleteClick"
        >
          <span v-html="iconTrash" class="action-icon" />
        </div>
      </div>
      <div
        ref="containerRef"
        class="swipe-content"
        :style="contentStyle"
        @touchstart.passive="onTouchStart"
        @touchmove="onTouchMove"
        @touchend.passive="onTouchEnd"
        @click="onContentClick"
      >
        <slot />
      </div>
    </template>
    <slot v-else />
  </div>
</template>

<style scoped>
.list-item {
  position: relative;
  overflow: hidden;
  background: var(--bg-page);
}

.list-item:not(:last-child)::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 16px;
  right: 16px;
  height: 1px;
  background: #f0f0f0;
  z-index: 2;
}

.list-item--swipeable:not(:last-child)::after {
  right: 0;
}

/* ── Action buttons (revealed on swipe) ────────────────────── */
.swipe-actions {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  display: flex;
}

.swipe-action {
  flex: 0 0 72px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  cursor: pointer;
}

.swipe-action--copy {
  background: var(--janote-income, #47B8E0);
}

.swipe-action--edit {
  background: #6EBB85;
}

.swipe-action--sort {
  background: var(--swipe-sort);
}

.swipe-action--delete {
  background: var(--janote-action, #F87171);
}

.swipe-action--disabled {
  opacity: 0.4;
  cursor: default;
}

.action-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
}

.action-icon :deep(svg) {
  width: 22px;
  height: 22px;
  stroke: #fff;
  fill: none;
}

/* ── Sliding content layer ─────────────────────────────────── */
.swipe-content {
  position: relative;
  z-index: 1;
  background: var(--bg-page);
  touch-action: pan-y;
  width: 100%;
}
</style>
