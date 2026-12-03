<template>
  <section class="category-move-page">
    <TopNavigation>
      <template #left><NavBack /></template>
      <template #center>
        <span class="nav-title">搬移分類</span>
      </template>
    </TopNavigation>

    <div class="move-content page">
      <!-- 將搬移的資料摘要 -->
      <div v-if="source && usage" class="summary-section">
        <ListGroup>
          <template #header-left>
            <span class="group-title">將搬移「{{ source.name }}」的資料</span>
          </template>
          <template #header-right>
            <span class="group-total">{{ usage.movableCount }} 筆</span>
          </template>
          <ListItem v-for="row in usageRows" :key="row.label">
            <div class="usage-row">
              <span>{{ row.label }}</span>
              <span class="usage-count">{{ row.count }} 筆</span>
            </div>
          </ListItem>
          <p v-if="usageRows.length === 0" class="empty-hint">沒有可搬移的資料</p>
        </ListGroup>
      </div>

      <!-- 目標分類 -->
      <div class="section-label">搬移到</div>
      <div class="grid-section">
        <CategoryGrid
          :categories="targets"
          :model-value="targetId"
          @update:model-value="onTargetChange"
        />
      </div>

      <div class="bottom-action">
        <button
          type="button"
          class="primary-btn"
          :disabled="!canMove || isMoving"
          @click="showConfirm = true"
        >
          搬移
        </button>
      </div>
    </div>

    <ConfirmModal
      :show="showConfirm"
      title="確認搬移"
      :message="confirmMessage"
      confirm-text="搬移"
      cancel-text="取消"
      @confirm="doMove"
      @cancel="showConfirm = false"
    />
  </section>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { useRouter, useRoute } from "vue-router";
import TopNavigation from "../components/TopNavigation.vue";
import NavBack from "../components/NavBack.vue";
import CategoryGrid from "../components/CategoryGrid.vue";
import ConfirmModal from "../components/ConfirmModal.vue";
import ListGroup from "../components/ListGroup.vue";
import ListItem from "../components/ListItem.vue";
import { useUserStore } from "../stores/userStore";
import { useTransactionStore } from "../stores/transactionStore";
import { useCategoryStore } from "../stores/categoryStore";
import type { CategoryUsage } from "../stores/categoryStore";
import type { Category } from "../types";

const router = useRouter();
const route = useRoute();
const userStore = useUserStore();
const transactionStore = useTransactionStore();
const categoryStore = useCategoryStore();

const sourceId = typeof route.params.id === "string" ? route.params.id : "";

const source = ref<Category | null>(null);
const usage = ref<CategoryUsage | null>(null);
const targetId = ref("");
const showConfirm = ref(false);
const isMoving = ref(false);

/** 目標：同類型、不是本身、未刪除 */
const targets = computed(() => {
  if (!source.value) return [];
  return transactionStore.categories.filter(
    (c) =>
      c.type === source.value?.type &&
      c.id !== sourceId &&
      !c.is_deleted &&
      c.user_id === userStore.activeUserId,
  );
});

const targetCategory = computed(
  () => targets.value.find((c) => c.id === targetId.value) ?? null,
);

/** 只列出筆數大於 0 的資料種類 */
const usageRows = computed(() => {
  if (!usage.value) return [];
  return [
    { label: "交易", count: usage.value.transactions },
    { label: "固定交易", count: usage.value.recurringTransactions },
    { label: "預算", count: usage.value.budgets },
    { label: "固定預算", count: usage.value.recurringBudgets },
  ].filter((row) => row.count > 0);
});

const canMove = computed(
  () => !!targetCategory.value && (usage.value?.movableCount ?? 0) > 0,
);

const confirmMessage = computed(
  () =>
    `將 ${usage.value?.movableCount ?? 0} 筆資料從「${source.value?.name ?? ""}」搬到「${targetCategory.value?.name ?? ""}」，確定？`,
);

function onTargetChange(value: string | string[]): void {
  targetId.value = Array.isArray(value) ? (value[0] ?? "") : value;
}

async function doMove(): Promise<void> {
  showConfirm.value = false;
  if (!canMove.value || isMoving.value || !source.value) return;
  isMoving.value = true;
  try {
    await categoryStore.moveCategory(sourceId, targetId.value);
    // 搬完回到分類列表，不問是否接著刪除
    router.replace({ name: "categories", query: { type: source.value.type } });
  } catch (e) {
    console.error("搬移分類失敗", e);
    isMoving.value = false;
  }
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
    (c) => c.id === sourceId && !c.is_deleted,
  );
  // 資產類不提供搬移；找不到分類也一併導回列表
  if (!found || found.type === "ASSET") {
    router.replace("/categories");
    return;
  }
  source.value = found;
  usage.value = await categoryStore.getUsage(found.id);
});
</script>

<style scoped>
.category-move-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: var(--bg-page);
  overflow: hidden;
}

.move-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}

.summary-section {
  flex-shrink: 0;
  padding: 13px 16px 0;
}

.group-title {
  min-width: 0;
  font-size: 16px;
  font-weight: 500;
  color: var(--text-primary);
  word-break: break-word;
}

.group-total {
  flex-shrink: 0;
  margin-left: 12px;
  font-size: 16px;
  font-weight: 700;
  color: var(--text-primary);
}

.usage-row {
  display: flex;
  justify-content: space-between;
  padding: 10px 16px;
  font-size: 15px;
  color: var(--text-primary);
}

.usage-count {
  font-weight: 700;
}

.empty-hint {
  padding: 16px;
  text-align: center;
  font-size: 14px;
  color: var(--text-secondary);
}

.section-label {
  flex-shrink: 0;
  padding: 16px 16px 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-secondary);
}

.grid-section {
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 0 12px 12px;
  border-bottom: 2px solid var(--border-primary);
}
</style>
