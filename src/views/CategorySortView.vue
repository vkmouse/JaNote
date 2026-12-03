<template>
  <section class="category-sort-page">
    <TopNavigation>
      <template #left><NavBack /></template>
      <template #center>
        <span class="nav-title">排序{{ typeLabel }}分類</span>
      </template>
    </TopNavigation>

    <div class="page-content page">
      <div v-if="displayList.length > 0" class="category-list">
        <ListGroup>
          <template #header-left>
            <span class="group-title">{{ typeLabel }}分類</span>
          </template>
          <template #header-right>
            <span class="group-count">{{ displayList.length }} 個</span>
          </template>
          <ListItem v-for="category in displayList" :key="category.id">
            <div
              :id="`category-row-${category.id}`"
              :class="[
                'category-row',
                { 'category-row--selected': category.id === selectedId },
              ]"
            >
              <CategoryIcon
                :category-name="category.name"
                :icon="category.icon"
                :color="category.color"
                color-mode="category"
              />
              <span class="category-name">{{ category.name }}</span>
            </div>
          </ListItem>
        </ListGroup>
      </div>
    </div>

    <CategoryBottomBar
      sorting
      :can-move-up="canMoveUp"
      :can-move-down="canMoveDown"
      @move="moveSelected"
      @done="finishSort"
    />
  </section>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, nextTick } from "vue";
import { useRouter, useRoute } from "vue-router";
import TopNavigation from "../components/TopNavigation.vue";
import NavBack from "../components/NavBack.vue";
import CategoryBottomBar from "../components/CategoryBottomBar.vue";
import CategoryIcon from "../components/CategoryIcon.vue";
import ListGroup from "../components/ListGroup.vue";
import ListItem from "../components/ListItem.vue";
import { useUserStore } from "../stores/userStore";
import { useTransactionStore } from "../stores/transactionStore";
import { useCategoryStore } from "../stores/categoryStore";
import type { Category, EntryType } from "../types";

const router = useRouter();
const route = useRoute();
const userStore = useUserStore();
const transactionStore = useTransactionStore();
const categoryStore = useCategoryStore();

const TYPE_LABELS: Record<EntryType, string> = {
  EXPENSE: "支出",
  INCOME: "收入",
  ASSET: "資產",
};

/** 被選中、要移動的分類 id */
const selectedId = typeof route.params.id === "string" ? route.params.id : "";

const entryType = ref<EntryType>("EXPENSE");
const typeLabel = computed(() => TYPE_LABELS[entryType.value]);

/** 暫存的順序，按「完成」才寫入；返回則直接放棄 */
const draftIds = ref<string[]>([]);
/** 進入時的順序，用來判斷有沒有變動 */
const originalIds = ref<string[]>([]);

/** 同類型、未刪除的分類（transactionStore 已依 sortOrder、id 排序） */
const categories = computed(() =>
  transactionStore.categories.filter(
    (c) =>
      c.type === entryType.value &&
      !c.is_deleted &&
      c.user_id === userStore.activeUserId,
  ),
);

const displayList = computed<Category[]>(() => {
  const byId = new Map(categories.value.map((c) => [c.id, c]));
  return draftIds.value
    .map((id) => byId.get(id))
    .filter((c): c is Category => !!c);
});

const hasSortChanges = computed(() =>
  draftIds.value.some((id, i) => id !== originalIds.value[i]),
);

const selectedIndex = computed(() => draftIds.value.indexOf(selectedId));
const canMoveUp = computed(() => selectedIndex.value > 0);
const canMoveDown = computed(
  () =>
    selectedIndex.value >= 0 && selectedIndex.value < draftIds.value.length - 1,
);

function moveSelected(delta: -1 | 1): void {
  const from = selectedIndex.value;
  const to = from + delta;
  if (from < 0 || to < 0 || to >= draftIds.value.length) return;
  const next = [...draftIds.value];
  const moved = next[from];
  const target = next[to];
  if (moved === undefined || target === undefined) return;
  next[from] = target;
  next[to] = moved;
  draftIds.value = next;
  scrollSelectedIntoView();
}

/** 移動後把選中列捲到可見範圍 */
async function scrollSelectedIntoView(): Promise<void> {
  await nextTick();
  document
    .getElementById(`category-row-${selectedId}`)
    ?.scrollIntoView({ block: "nearest" });
}

async function finishSort(): Promise<void> {
  if (hasSortChanges.value) {
    try {
      await categoryStore.reorderCategories(entryType.value, draftIds.value);
    } catch (e) {
      console.error("儲存排序失敗", e);
    }
  }
  router.back();
}

onMounted(async () => {
  await userStore.loadUser();
  // 共享（唯讀）模式不能管理分類
  if (userStore.isViewingShared) {
    router.replace("/categories");
    return;
  }
  await transactionStore.loadCategories();
  const found = transactionStore.categories.find(
    (c) => c.id === selectedId && !c.is_deleted,
  );
  if (!found) {
    router.replace("/categories");
    return;
  }
  entryType.value = found.type;
  const ids = categories.value.map((c) => c.id);
  originalIds.value = ids;
  draftIds.value = [...ids];
  scrollSelectedIntoView();
});
</script>

<style scoped>
.category-sort-page {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

.page-content {
  flex: 1;
  background: var(--bg-page);
  padding-bottom: calc(120px + env(safe-area-inset-bottom));
}

.group-title {
  font-size: 16px;
  font-weight: 500;
  color: var(--text-primary);
}

.group-count {
  font-size: 16px;
  font-weight: 700;
  color: var(--text-primary);
}

.category-list {
  padding: 13px 16px 0;
}

.category-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background: var(--bg-page);
  /* 移動後捲動，避免選中列被固定導覽列、底部操作列遮住 */
  scroll-margin-top: 72px;
  scroll-margin-bottom: calc(120px + env(safe-area-inset-bottom));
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
