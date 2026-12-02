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
      <div v-if="source" class="summary-section">
        <div class="section-label">將搬移「{{ source.name }}」底下的資料</div>
        <ul v-if="usage && usage.movableCount > 0" class="usage-list">
          <li v-if="usage.transactions > 0">交易 {{ usage.transactions }} 筆</li>
          <li v-if="usage.recurringTransactions > 0">
            固定交易 {{ usage.recurringTransactions }} 筆
          </li>
          <li v-if="usage.budgets > 0">預算 {{ usage.budgets }} 筆</li>
          <li v-if="usage.recurringBudgets > 0">
            固定預算 {{ usage.recurringBudgets }} 筆
          </li>
        </ul>
        <p v-else-if="usage" class="empty-hint">沒有可搬移的資料</p>
      </div>

      <!-- 目標分類 -->
      <div class="section-label target-label">搬移到</div>
      <div class="grid-section">
        <CategoryGrid
          :categories="targets"
          :model-value="targetId"
          @update:model-value="onTargetChange"
        />
      </div>
    </div>

    <div class="bottom-bar">
      <button class="move-btn" :disabled="!canMove || isMoving" @click="showConfirm = true">
        搬移
      </button>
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
  background: var(--bg-page);
}

.nav-title {
  font-size: 16px;
  font-weight: 700;
  color: var(--text-primary);
}

.move-content {
  padding: 12px 12px 110px;
}

.summary-section {
  margin-bottom: 20px;
  padding: 0 4px;
}

.section-label {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-secondary);
  word-break: break-word;
}

.target-label {
  margin-bottom: 8px;
  padding: 0 4px;
}

.usage-list {
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.8;
  color: var(--text-primary);
}

.empty-hint {
  margin: 8px 0 0;
  font-size: 14px;
  color: var(--text-secondary);
}

.bottom-bar {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  max-width: 480px;
  margin: 0 auto;
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
  background: var(--bg-page);
}

.move-btn {
  width: 100%;
  padding: 14px;
  border: none;
  border-radius: 10px;
  background: var(--text-primary);
  color: var(--bg-page);
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
}

.move-btn:disabled {
  background: var(--bg-active);
  color: var(--text-disabled);
  cursor: default;
}
</style>
