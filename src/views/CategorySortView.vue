<template>
  <section class="category-sort-page">
    <TopNavigation>
      <template #left><NavBack /></template>
      <template #center>
        <span class="nav-title">排序{{ typeLabel }}分類</span>
      </template>
    </TopNavigation>

    <div class="sort-content page">
      <div v-if="displayList.length > 0" class="category-list">
        <ListGroup>
          <template #header-left>
            <span class="group-title">{{ typeLabel }}分類</span>
          </template>
          <template #header-right>
            <span class="group-count">{{ displayList.length }} 個</span>
          </template>
          <ListItem v-for="category in displayList" :key="category.id">
            <CategoryRow
              :id="`category-row-${category.id}`"
              class="sort-row"
              :category="category"
              :selected="category.id === selectedId"
            />
          </ListItem>
        </ListGroup>
      </div>

      <!-- 底部操作：上移、下移調整選中的分類；取消放棄、確定儲存 -->
      <div class="bottom-action sort-actions">
        <div class="action-row">
          <button
            type="button"
            class="secondary-btn"
            :disabled="!canMoveUp"
            @click="moveSelected(-1)"
          >
            <span class="btn-icon btn-icon--up" v-html="iconChevronDown"></span>
            上移
          </button>
          <button
            type="button"
            class="secondary-btn"
            :disabled="!canMoveDown"
            @click="moveSelected(1)"
          >
            <span class="btn-icon" v-html="iconChevronDown"></span>
            下移
          </button>
        </div>
        <div class="action-row">
          <button type="button" class="secondary-btn" @click="cancelSort">
            取消
          </button>
          <button
            type="button"
            class="primary-btn"
            :disabled="isSaving"
            @click="finishSort"
          >
            確定
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, nextTick } from "vue";
import { useRouter, useRoute } from "vue-router";
import TopNavigation from "../components/TopNavigation.vue";
import NavBack from "../components/NavBack.vue";
import CategoryRow from "../components/CategoryRow.vue";
import ListGroup from "../components/ListGroup.vue";
import ListItem from "../components/ListItem.vue";
import { useUserStore } from "../stores/userStore";
import { useTransactionStore } from "../stores/transactionStore";
import { useCategoryStore } from "../stores/categoryStore";
import { useCategoryPageGuard } from "../composables/useCategoryPageGuard";
import { ENTRY_TYPE_LABELS } from "../utils/categoryLookup";
import { iconChevronDown } from "../utils/icons";
import type { Category, EntryType } from "../types";

const router = useRouter();
const route = useRoute();
const userStore = useUserStore();
const transactionStore = useTransactionStore();
const categoryStore = useCategoryStore();
const { ensureCanManage, loadCategory } = useCategoryPageGuard();

/** 被選中、要移動的分類 id */
const selectedId = typeof route.params.id === "string" ? route.params.id : "";

const entryType = ref<EntryType>("EXPENSE");
const typeLabel = computed(() => ENTRY_TYPE_LABELS[entryType.value]);

/** 暫存的順序，按「完成」才寫入；返回則直接放棄 */
const draftIds = ref<string[]>([]);
/** 進入時的順序，用來判斷有沒有變動 */
const originalIds = ref<string[]>([]);
const isSaving = ref(false);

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

/** 取消：放棄暫存的順序，直接返回 */
function cancelSort(): void {
  router.back();
}

/** 確定：有變動才寫入，然後返回 */
async function finishSort(): Promise<void> {
  if (isSaving.value) return;
  isSaving.value = true;
  try {
    if (hasSortChanges.value) {
      await categoryStore.reorderCategories(entryType.value, draftIds.value);
    }
    router.back();
  } catch (e) {
    console.error("儲存排序失敗", e);
  } finally {
    isSaving.value = false;
  }
}

onMounted(async () => {
  if (!(await ensureCanManage())) return;
  const found = await loadCategory(selectedId);
  if (!found) return;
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
  height: 100vh;
  /* 手機瀏覽器網址列會讓 100vh 比可視高度高，底部按鈕被推出畫面；支援時改用動態視窗高度 */
  height: 100dvh;
  background: var(--bg-page);
  overflow: hidden;
}

.sort-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}

/* 列表在自己的區塊內捲動，底部操作列固定不動 */
.category-list {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 13px 16px 12px;
}

/* 移動後捲動，避免選中列貼在區塊邊緣 */
.sort-row {
  scroll-margin: 8px 0;
}

/* 底部留白與其他頁面的底部操作列一致（24px），按鈕不貼著手機邊緣 */
.sort-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 16px calc(24px + env(safe-area-inset-bottom));
  border-top: 2px solid var(--border-primary);
  background: var(--bg-page);
}

.action-row {
  display: flex;
  gap: 10px;
}

.btn-icon {
  display: flex;
}

.btn-icon :deep(svg) {
  width: 20px;
  height: 20px;
}

/* 沒有向上的箭頭 SVG，用向下箭頭靜態旋轉 180 度 */
.btn-icon--up {
  transform: rotate(180deg);
}
</style>
