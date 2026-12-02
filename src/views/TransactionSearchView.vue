<template>
  <section class="search-page">
    <TopNavigation>
      <template #left><NavBack /></template>
      <template #right><NavSync /><NavAvatar /></template>
    </TopNavigation>

    <div class="page-content page">
      <!-- Search bar + filter panel -->
      <div class="search-section">
        <div class="search-bar">
          <span class="search-icon" v-html="iconSearch" />
          <input
            ref="inputRef"
            v-model="searchQuery"
            type="text"
            class="search-input"
            placeholder="搜尋交易備註"
            autocomplete="off"
          />
          <button
            class="clear-btn"
            :class="{ invisible: !searchQuery }"
            @click="clearSearch"
            aria-label="清除搜尋"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
              stroke-linecap="round"
            >
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
          <button
            class="funnel-btn"
            @click="showFilterModal = true"
            aria-label="篩選"
          >
            <span class="funnel-icon" v-html="iconFunnel" />
            <span v-if="hasTimeOrCategoryFilter" class="filter-dot" />
          </button>
        </div>

        <!-- Active filter summary -->
        <div v-if="hasTimeOrCategoryFilter" class="filter-summary">
          {{ activeSummary }}
        </div>
      </div>

      <!-- Chart：依年月／年分組，點切片可在中央查看該組金額 -->
      <div v-if="showChart" class="chart-section">
        <div class="header-section">
          <div class="left-controls">
            <ViewModeToggle v-model="chartGroup" :show-custom="false" />
          </div>
          <div class="right-controls">
            <TypeToggle v-model="chartType" />
          </div>
        </div>

        <div class="chart-wrapper">
          <DonutChart
            :swipeable="false"
            :selectable="true"
            :active-label="chartActiveSlice?.sliceLabel ?? null"
            :center-label="chartCenterLabel"
            :center-balance="chartCenterBalance"
            :slices="chartSlices"
            @slice-click="toggleChartSlice"
          />
          <div v-if="chartSlices.length === 0" class="chart-empty-text">
            <p>{{ chartEmptyText }}</p>
          </div>
        </div>
      </div>

      <!-- Search Results -->
      <div class="search-results">
        <div v-if="!hasAnyFilter" class="empty-state">
          <p>輸入關鍵字或設定篩選條件</p>
        </div>

        <div v-else-if="groupedResults.length === 0" class="empty-state">
          <p>找不到符合條件的交易</p>
        </div>

        <div v-else class="daily-groups">
          <ListGroup
            v-for="group in groupedResults"
            :key="group.date"
          >
            <template #header-left>
              <span class="date-title">{{ group.dateDisplay }}</span>
            </template>
            <template #header-right>
              <span
                class="daily-total"
                :class="group.total >= 0 ? 'income' : 'expense'"
              >
                ${{
                  (group.total >= 0
                    ? group.total
                    : Math.abs(group.total)
                  ).toLocaleString()
                }}
              </span>
            </template>
            <ListItem
              v-for="transaction in group.transactions"
              :key="transaction.id"
              :swipeable="!isViewingShared"
              :copyable="true"
              @delete="onSwipeDelete(transaction.id)"
              @edit="editTransaction(transaction.id)"
              @copy="copyTransaction(transaction)"
            >
              <div class="transaction-item">
                <div class="item-left">
                  <CategoryIcon
                    :category-name="getCategoryName(transaction.category_id)"
                    :icon="transactionStore.findCategory(transaction.category_id)?.icon"
                    color-mode="type"
                    :entry-type="transaction.type"
                  />
                  <span class="category-name">
                    <span
                      v-for="(part, i) in highlightMatch(transaction.note, searchQuery)"
                      :key="i"
                      :class="{ highlight: part.match }"
                      >{{ part.text }}</span
                    >
                    <span v-if="!transaction.note" class="no-note">無備註</span>
                  </span>
                </div>
                <div :class="['item-amount', transaction.type.toLowerCase()]">
                  ${{ transaction.type === "EXPENSE" ? "-" : ""
                  }}{{ transaction.amount.toLocaleString() }}
                </div>
              </div>
            </ListItem>
          </ListGroup>
        </div>
      </div>
    </div>

    <!-- Filter Modal -->
    <SearchFilterPanel
      :show="showFilterModal"
      v-model:timeMode="timeMode"
      v-model:year="selectedYear"
      v-model:month="selectedMonth"
      v-model:startDate="customStartDate"
      v-model:endDate="customEndDate"
      v-model:categoryIds="selectedCategoryIds"
      :categories="transactionStore.visibleCategories"
      @close="showFilterModal = false"
    />

    <ConfirmModal
      :show="showDeleteConfirm"
      title="刪除交易"
      message="確定要刪除這筆交易嗎？此操作無法復原。"
      confirm-text="刪除"
      cancel-text="取消"
      variant="danger"
      @confirm="confirmDelete"
      @cancel="cancelDelete"
    />
  </section>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch, nextTick } from "vue";
import { useRouter } from "vue-router";
import TopNavigation from "../components/TopNavigation.vue";
import NavBack from "../components/NavBack.vue";
import NavSync from "../components/NavSync.vue";
import NavAvatar from "../components/NavAvatar.vue";
import type { Transaction, TransactionType } from "../types";
import CategoryIcon from "../components/CategoryIcon.vue";
import ListGroup from "../components/ListGroup.vue";
import ListItem from "../components/ListItem.vue";
import { useUserStore } from "../stores/userStore";
import { useTransactionStore } from "../stores/transactionStore";
import ConfirmModal from "../components/ConfirmModal.vue";
import { useSharedSwipeContext } from "../composables/useSharedSwipeContext";
import { useDeleteConfirm } from "../composables/useDeleteConfirm";
import SearchFilterPanel from "../components/SearchFilterPanel.vue";
import DonutChart from "../components/DonutChart.vue";
import type { DonutSlice } from "../components/DonutChart.vue";
import ViewModeToggle from "../components/ViewModeToggle.vue";
import TypeToggle from "../components/TypeToggle.vue";
import { iconFunnel, iconSearch } from "../utils/icons";
import { useSearchFilters } from "../composables/useSearchFilters";
import { highlightMatch } from "../utils/highlightMatch";

interface DailyGroup {
  date: string;
  dateDisplay: string;
  total: number;
  transactions: Transaction[];
}

const router = useRouter();
const userStore = useUserStore();
const transactionStore = useTransactionStore();

useSharedSwipeContext();

// ── Search & filter state ─────────────────────────────────────────────────────

const {
  searchQuery,
  timeMode,
  selectedYear,
  selectedMonth,
  customStartDate,
  customEndDate,
  selectedCategoryIds,
  hasAnyFilter,
  hasTimeOrCategoryFilter,
  activeSummary,
  matchesTime,
  matchesCategory,
  matchesText,
  restoreFromUrl,
} = useSearchFilters();

const inputRef = ref<HTMLInputElement | null>(null);
const showFilterModal = ref(false);

const isViewingShared = computed(() => userStore.isViewingShared);

// ── Delete state ──────────────────────────────────────────────────────────────

const {
  showDeleteConfirm,
  requestDelete: onSwipeDelete,
  confirmDelete,
  cancelDelete,
} = useDeleteConfirm<string>(async (id) => {
  if (isViewingShared.value) return;
  await transactionStore.deleteTransaction(id);
});

// ── Actions ───────────────────────────────────────────────────────────────────

const clearSearch = () => {
  searchQuery.value = "";
  nextTick(() => inputRef.value?.focus());
};

const editTransaction = (id: string) => {
  if (isViewingShared.value) return;
  router.push(`/transaction/${id}/edit`);
};

const copyTransaction = (transaction: Transaction) => {
  if (isViewingShared.value) return;
  // 不帶 date，新增頁會預設為當下時間
  router.push({
    name: "transaction-new",
    state: {
      prefill: {
        type: transaction.type,
        note: transaction.note,
        amount: transaction.amount,
        category_id: transaction.category_id,
      },
    },
  });
};

const getCategoryName = (categoryId: string): string =>
  transactionStore.getCategoryDisplayName(categoryId);

// ── Filter logic ──────────────────────────────────────────────────────────────

const searchResults = computed(() => {
  if (!hasAnyFilter.value) return [];

  return transactionStore.visibleTransactions.filter((t) => {
    if (timeMode.value !== "") {
      const dateValue: unknown = t.date;
      const dateString =
        typeof dateValue === "string" ? dateValue.replace(/-/g, "/") : dateValue;
      const date = new Date(dateString as string | number);
      if (isNaN(date.getTime())) return false;
      if (!matchesTime(date)) return false;
    }

    return matchesCategory(t.category_id) && matchesText(t.note || "");
  });
});

const groupedResults = computed<DailyGroup[]>(() => {
  const groups = new Map<string, DailyGroup>();
  const sorted = [...searchResults.value].sort((a, b) => b.date - a.date);

  sorted.forEach((transaction) => {
    const date = new Date(transaction.date);
    const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

    if (!groups.has(dateKey)) {
      const weekDays = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];
      groups.set(dateKey, {
        date: dateKey,
        dateDisplay: `${date.getFullYear()}/${String(date.getMonth() + 1).padStart(2, "0")}/${String(date.getDate()).padStart(2, "0")} ${weekDays[date.getDay()]}`,
        total: 0,
        transactions: [],
      });
    }

    const group = groups.get(dateKey)!;
    group.transactions.push(transaction);
    if (transaction.type === "EXPENSE") {
      group.total -= transaction.amount;
    } else {
      group.total += transaction.amount;
    }
  });

  return Array.from(groups.values());
});

// ── Chart（依年月／年分組的圓餅圖）────────────────────────────────────────────

const CHART_COLOR_COUNT = 12;

// 只是頁面內的顯示偏好，不寫入網址（useSearchFilters 的 mode 代表時間篩選）
const chartGroup = ref<"monthly" | "yearly">("monthly");
const chartType = ref<TransactionType>("EXPENSE");

const showChart = computed(
  () => hasAnyFilter.value && searchResults.value.length > 0,
);

// 以 [分組鍵, 金額加總] 表示，鍵為補零字串，所以字串由大到小即為新到舊
const chartTotals = computed<[string, number][]>(() => {
  const totals = new Map<string, number>();

  searchResults.value.forEach((transaction) => {
    if (transaction.type !== chartType.value) return;

    const date = new Date(transaction.date);
    const year = String(date.getFullYear());
    const key =
      chartGroup.value === "yearly"
        ? year
        : `${year}/${String(date.getMonth() + 1).padStart(2, "0")}`;
    totals.set(key, (totals.get(key) ?? 0) + transaction.amount);
  });

  return Array.from(totals.entries()).sort(([a], [b]) => (a < b ? 1 : -1));
});

const chartSlices = computed<DonutSlice[]>(() =>
  chartTotals.value.map(([label, value], index) => ({
    sliceLabel: label,
    sliceValue: value,
    sliceColor: `var(--chart-series-${(index % CHART_COLOR_COUNT) + 1})`,
  })),
);

const chartTotal = computed(() =>
  chartTotals.value.reduce((sum, [, value]) => sum + value, 0),
);

const chartTypeText = computed(() =>
  chartType.value === "EXPENSE" ? "支出" : "收入",
);

const chartSelectedLabel = ref<string | null>(null);

// 結果變動後若所選分組已不存在，會自然回到總額，不必額外重設
const chartActiveSlice = computed(
  () =>
    chartSlices.value.find(
      (slice) => slice.sliceLabel === chartSelectedLabel.value,
    ) ?? null,
);

const toggleChartSlice = (label: string) => {
  chartSelectedLabel.value = chartSelectedLabel.value === label ? null : label;
};

// 換分組或類型後，原本選的切片已不是同一件事，直接清除
watch([chartGroup, chartType], () => {
  chartSelectedLabel.value = null;
});

// 選了切片：中央顯示「分組 + 支出/收入」與該組金額；沒選：顯示總額
const chartCenterLabel = computed(() =>
  chartActiveSlice.value
    ? `${chartActiveSlice.value.sliceLabel} ${chartTypeText.value}`
    : `總${chartTypeText.value}`,
);

const chartCenterBalance = computed(
  () =>
    `$${(chartActiveSlice.value?.sliceValue ?? chartTotal.value).toLocaleString()}`,
);

const chartEmptyText = computed(() => `暫無${chartTypeText.value}資料`);

// ── Lifecycle ─────────────────────────────────────────────────────────────────

onMounted(async () => {
  await userStore.loadUser();
  inputRef.value?.focus();
  await restoreFromUrl();

  await Promise.all([
    transactionStore.loadTransactions(),
    transactionStore.loadCategories(),
  ]);
});
</script>

<style scoped>
.search-page {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.page-content {
  flex: 1;
  background: var(--bg-page);
  padding-bottom: 24px;
  overflow-y: auto;
}

/* ── Search section ── */
.search-section {
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.search-bar {
  height: 39px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  background: var(--bg-card);
  border: 2px solid var(--border-primary);
  border-radius: 20px;
  transition: border-color 0.15s;
}

.search-bar:focus-within {
  border-color: var(--text-primary, #333);
}

.search-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: var(--text-secondary);
}

.search-icon :deep(svg) {
  width: 24px;
  height: 24px;
}

.search-input {
  flex: 1;
  border: none;
  background: transparent;
  font-size: 16px;
  color: var(--text-primary);
  outline: none;
  font-family: inherit;
  min-width: 0;
}

.search-input::placeholder {
  color: var(--text-disabled);
}

.clear-btn {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: var(--text-disabled, #bbb);
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  flex-shrink: 0;
  padding: 0;
  transition: background 0.15s;
}

.clear-btn.invisible {
  visibility: hidden;
  pointer-events: none;
}

/* ── Funnel button (inside search bar) ── */
.funnel-btn {
  position: relative;
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  border: none;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
  color: var(--text-secondary);
  -webkit-tap-highlight-color: transparent;
}

.funnel-icon {
  display: flex;
  align-items: center;
  justify-content: center;
}

.funnel-icon :deep(svg) {
  width: 24px;
  height: 24px;
  stroke: currentColor;
}

.filter-dot {
  position: absolute;
  top: 1px;
  right: 1px;
  width: 8px;
  height: 8px;
  background: var(--state-danger);
  border-radius: 50%;
  border: 1.5px solid var(--bg-card);
}

/* ── Active filter summary ── */
.filter-summary {
  font-size: 12px;
  color: var(--text-secondary, #888);
  padding: 0 4px;
}

/* ── Chart ── */
.header-section {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 13px 12px;
}

.left-controls {
  display: flex;
  align-items: center;
  justify-content: flex-start;
}

.right-controls {
  display: flex;
  align-items: center;
  justify-content: flex-end;
}

.chart-wrapper {
  padding: 0 16px 16px;
}

.chart-empty-text {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px 0 8px;
  color: var(--text-disabled);
  font-size: 14px;
}

/* ── Results ── */
.search-results {
  padding: 0 16px;
}

.empty-state {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 260px;
  color: var(--text-disabled);
  font-size: 14px;
}

.daily-groups {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding-top: 4px;
}

.date-title {
  font-size: 16px;
  font-weight: 500;
  color: var(--text-primary);
}

.daily-total {
  font-size: 16px;
  font-weight: 700;
}

.daily-total.expense {
  color: var(--janote-expense);
}

.daily-total.income {
  color: var(--janote-income);
}

.transaction-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px;
  cursor: pointer;
  position: relative;
  background: var(--bg-page);
}

.item-left {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
  min-width: 0;
}

.category-name {
  font-size: 16px;
  font-weight: 500;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

.no-note {
  color: var(--text-disabled);
}

.highlight {
  background: rgba(255, 200, 0, 0.4);
  border-radius: 2px;
}

.item-amount {
  font-size: 16px;
  font-weight: 700;
  flex-shrink: 0;
  margin-left: 16px;
  color: var(--text-primary);
}
</style>
