<template>
  <section class="category-page">
    <TopNavigation>
      <template #left><NavMenu /></template>
      <template #center>
        <span class="nav-title">分類管理</span>
      </template>
      <template #right><NavSync /><NavAvatar /></template>
    </TopNavigation>

    <div class="page-content page">
      <!-- 左：記帳／資產徽章；右：支出／收入切換（資產不分收支） -->
      <div class="header-section">
        <button
          type="button"
          :class="['page-badge', isAsset ? 'asset-badge' : 'transaction-badge']"
          @click="toggleAsset"
        >
          <span
            class="page-badge-icon"
            v-html="isAsset ? iconPieChart : iconDollarCircle"
          ></span>
          <span class="page-badge-label">{{ isAsset ? "資產" : "記帳" }}</span>
        </button>
        <TypeToggle v-if="!isAsset" v-model="activeType" />
      </div>

      <p v-if="isViewingShared" class="shared-hint">
        目前檢視的是共享帳號，無法管理分類
      </p>

      <div v-if="categories.length > 0" class="category-list">
        <ListGroup>
          <template #header-left>
            <span class="group-title">{{ typeLabel }}分類</span>
          </template>
          <template #header-right>
            <span class="group-count">{{ categories.length }} 個</span>
          </template>
          <ListItem
            v-for="category in categories"
            :key="category.id"
            :swipeable="!isViewingShared"
            :sortable="true"
            :delete-disabled="categoryStore.isLockedCategory(category)"
            @edit="goToEdit(category.id)"
            @sort="goToSort(category.id)"
            @delete="onDeleteClick(category)"
          >
            <div class="category-row">
              <CategoryIcon
                :category-name="category.name"
                :icon="category.icon"
                :color="category.color"
                color-mode="category"
              />
              <span class="category-name">{{ category.name }}</span>
              <span
                v-if="categoryStore.isLockedCategory(category)"
                class="lock-icon"
                aria-label="不可刪除"
                v-html="iconLock"
              ></span>
            </div>
          </ListItem>
        </ListGroup>
      </div>
      <p v-else class="empty-text">暫無分類</p>
    </div>

    <CategoryBottomBar :add-disabled="isViewingShared" @add="goToNew" />

    <!-- 刪除二次確認（沒有任何關聯時） -->
    <ConfirmModal
      :show="showDeleteConfirm"
      title="刪除分類"
      message="確定要刪除這個分類嗎？此操作無法復原。"
      confirm-text="刪除"
      cancel-text="取消"
      variant="danger"
      @confirm="confirmDelete"
      @cancel="cancelDelete"
    />

    <!-- 刪除被擋（有關聯資料時） -->
    <ConfirmModal
      :show="blocked !== null"
      title="無法刪除"
      :confirm-text="blockedCanMove ? '前往搬移' : '知道了'"
      :cancel-text="blockedCanMove ? '知道了' : ''"
      @confirm="onBlockedConfirm"
      @cancel="blocked = null"
    >
      <div v-if="blocked" class="usage-body">
        <p>「{{ blocked.category.name }}」底下還有資料：</p>
        <ul class="usage-list">
          <li v-if="blocked.usage.transactions > 0">
            交易 {{ blocked.usage.transactions }} 筆
          </li>
          <li v-if="blocked.usage.recurringTransactions > 0">
            固定交易 {{ blocked.usage.recurringTransactions }} 筆
          </li>
          <li v-if="blocked.usage.budgets > 0">
            預算 {{ blocked.usage.budgets }} 筆
          </li>
          <li v-if="blocked.usage.recurringBudgets > 0">
            固定預算 {{ blocked.usage.recurringBudgets }} 筆
          </li>
          <li v-if="blocked.usage.assetNames.length > 0">
            資產 {{ blocked.usage.assetNames.length }} 項：{{
              assetNamesText(blocked.usage.assetNames)
            }}
          </li>
        </ul>
        <p v-if="blocked.usage.assetNames.length > 0">
          資產須逐筆修改該資產的每一筆紀錄，才能換到其他分類。
        </p>
        <p v-else>請先把這些資料搬移到其他分類，才能刪除。</p>
      </div>
    </ConfirmModal>
  </section>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from "vue";
import { useRouter, useRoute } from "vue-router";
import TopNavigation from "../components/TopNavigation.vue";
import NavMenu from "../components/NavMenu.vue";
import NavSync from "../components/NavSync.vue";
import NavAvatar from "../components/NavAvatar.vue";
import TypeToggle from "../components/TypeToggle.vue";
import CategoryBottomBar from "../components/CategoryBottomBar.vue";
import CategoryIcon from "../components/CategoryIcon.vue";
import ListGroup from "../components/ListGroup.vue";
import ListItem from "../components/ListItem.vue";
import ConfirmModal from "../components/ConfirmModal.vue";
import { useDeleteConfirm } from "../composables/useDeleteConfirm";
import { useUserStore } from "../stores/userStore";
import { useTransactionStore } from "../stores/transactionStore";
import { useCategoryStore } from "../stores/categoryStore";
import type { CategoryUsage } from "../stores/categoryStore";
import { iconDollarCircle, iconLock, iconPieChart } from "../utils/icons";
import type { Category, EntryType, TransactionType } from "../types";

const router = useRouter();
const route = useRoute();
const userStore = useUserStore();
const transactionStore = useTransactionStore();
const categoryStore = useCategoryStore();

const isViewingShared = computed(() => userStore.isViewingShared);

// ── 類型頁籤（記在網址 query，從編輯頁返回時還在同一個類型） ──────────
const TYPE_LABELS: Record<EntryType, string> = {
  EXPENSE: "支出",
  INCOME: "收入",
  ASSET: "資產",
};

function parseType(value: unknown): EntryType {
  return value === "INCOME" || value === "ASSET" ? value : "EXPENSE";
}

const activeType = ref<EntryType>(parseType(route.query.type));
const typeLabel = computed(() => TYPE_LABELS[activeType.value]);

watch(activeType, (type) => {
  router.replace({ query: { type } });
});

const isAsset = computed(() => activeType.value === "ASSET");
/** 從資產切回記帳時，回到原本看的支出或收入 */
let lastTransactionType: TransactionType =
  activeType.value === "INCOME" ? "INCOME" : "EXPENSE";

function toggleAsset(): void {
  if (activeType.value === "ASSET") {
    activeType.value = lastTransactionType;
  } else {
    lastTransactionType = activeType.value;
    activeType.value = "ASSET";
  }
}

// ── 列表 ────────────────────────────────────────────────────
/** 目前類型、未刪除的分類（transactionStore 已依 sortOrder、id 排序） */
const categories = computed(() =>
  transactionStore.categories.filter(
    (c) =>
      c.type === activeType.value &&
      !c.is_deleted &&
      c.user_id === userStore.activeUserId,
  ),
);

// ── 新增、編輯 ──────────────────────────────────────────────
function goToNew(): void {
  if (isViewingShared.value) return;
  router.push({ name: "category-new", query: { type: activeType.value } });
}

function goToEdit(id: string): void {
  if (isViewingShared.value) return;
  router.push({ name: "category-edit", params: { id } });
}

function goToSort(id: string): void {
  if (isViewingShared.value) return;
  router.push({ name: "category-sort", params: { id } });
}

// ── 刪除 ────────────────────────────────────────────────────
const {
  showDeleteConfirm,
  requestDelete,
  confirmDelete,
  cancelDelete,
} = useDeleteConfirm<string>(async (id) => {
  if (isViewingShared.value) return;
  try {
    await categoryStore.deleteCategory(id);
  } catch (e) {
    console.error("刪除分類失敗", e);
  }
});

/** 有關聯資料而不能刪除時，顯示的資訊 */
const blocked = ref<{ category: Category; usage: CategoryUsage } | null>(null);

/** 有可搬移的資料時才提供「前往搬移」（資產不能搬移） */
const blockedCanMove = computed(
  () => (blocked.value?.usage.movableCount ?? 0) > 0,
);

async function onDeleteClick(category: Category): Promise<void> {
  if (isViewingShared.value) return;
  const usage = await categoryStore.getUsage(category.id);
  if (usage.hasAny) {
    blocked.value = { category, usage };
  } else {
    requestDelete(category.id);
  }
}

function onBlockedConfirm(): void {
  const current = blocked.value;
  blocked.value = null;
  // 「知道了」只關閉；有可搬移資料時，確認鈕是「前往搬移」
  if (current && current.usage.movableCount > 0) {
    router.push({ name: "category-move", params: { id: current.category.id } });
  }
}

/** 資產名稱最多列 5 個，其餘寫「等 N 項」 */
function assetNamesText(names: string[]): string {
  const MAX = 5;
  if (names.length <= MAX) return names.join("、");
  return `${names.slice(0, MAX).join("、")} 等 ${names.length} 項`;
}

onMounted(async () => {
  await userStore.loadUser();
  await transactionStore.loadCategories();
});
</script>

<style scoped>
.category-page {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

.page-content {
  flex: 1;
  background: var(--bg-page);
  padding-bottom: calc(120px + env(safe-area-inset-bottom));
}

.header-section {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 60px;
  padding: 13px 12px;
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

.shared-hint {
  margin: 0 16px 12px;
  font-size: 13px;
  color: var(--text-secondary);
}

.category-list {
  padding: 0 16px;
}

.category-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background: var(--bg-page);
}

.category-name {
  flex: 1;
  min-width: 0;
  font-size: 16px;
  font-weight: 500;
  color: var(--text-primary);
  word-break: break-word;
}

.lock-icon {
  display: flex;
  flex-shrink: 0;
  color: var(--text-secondary);
}

.lock-icon :deep(svg) {
  width: 18px;
  height: 18px;
}

.empty-text {
  margin: 40px 0;
  text-align: center;
  font-size: 14px;
  color: var(--text-secondary);
}

.usage-body p {
  margin: 0;
  text-align: center;
  font-size: 14px;
  line-height: 1.6;
  color: var(--text-secondary);
}

.usage-list {
  margin: 8px 0;
  padding: 0;
  list-style: none;
  text-align: center;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.8;
  color: var(--text-primary);
}
</style>
