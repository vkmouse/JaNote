import { defineStore } from "pinia";
import { categoryRepository } from "../db/repositories/categoryRepository";
import { categoryBatchRepository } from "../db/repositories/categoryBatchRepository";
import { transactionRepository } from "../db/repositories/transactionRepository";
import { recurringTransactionRepository } from "../db/repositories/recurringTransactionRepository";
import { budgetRepository } from "../db/repositories/budgetRepository";
import { recurringBudgetRepository } from "../db/repositories/recurringBudgetRepository";
import { assetRepository } from "../db/repositories/assetRepository";
import { syncQueueRepository } from "../db/repositories/syncQueueRepository";
import { userRepository } from "../db/repositories/userRepository";
import { useTransactionStore } from "./transactionStore";
import { useAssetStore } from "./assetStore";
import { useBudgetStore } from "./budgetStore";
import { useRecurringStore } from "./recurringStore";
import type {
  Budget,
  BudgetPayload,
  Category,
  CategoryPayload,
  EntryType,
  RecurringBudget,
  RecurringBudgetPayload,
  RecurringTransaction,
  RecurringTransactionPayload,
  SyncQueueItem,
  Transaction,
  TransactionPayload,
} from "../types";

/** 「其他」分類（支出、收入）不可刪除、不可改名 */
const LOCKED_CATEGORY_NAME = "其他";

/** 分類的關聯統計，刪除與搬移共用 */
export interface CategoryUsage {
  /** 交易（未刪除） */
  transactions: number;
  /** 固定交易（未刪除，含已停用） */
  recurringTransactions: number;
  /** 預算（未刪除） */
  budgets: number;
  /** 固定預算（未刪除，含已停用） */
  recurringBudgets: number;
  /** 資產以「名稱」為單位的項目清單（未刪除、去重）；只有資產類分類才會有 */
  assetNames: string[];
  /** 可搬移的筆數：交易 + 固定交易 + 預算 + 固定預算（不含資產） */
  movableCount: number;
  /** 是否有任何關聯（含資產） */
  hasAny: boolean;
}

/** 可搬移的資料種類與筆數，只列出筆數大於 0 的（刪除被擋、搬移頁共用） */
export function getMovableUsageRows(
  usage: CategoryUsage,
): { label: string; count: number }[] {
  return [
    { label: "交易", count: usage.transactions },
    { label: "固定交易", count: usage.recurringTransactions },
    { label: "預算", count: usage.budgets },
    { label: "固定預算", count: usage.recurringBudgets },
  ].filter((row) => row.count > 0);
}

function toCategoryPayload(category: Category): CategoryPayload {
  return {
    id: category.id,
    user_id: category.user_id,
    name: category.name,
    type: category.type,
    sort_order: category.sortOrder,
    icon: category.icon ?? null,
    color: category.color ?? null,
  };
}

/** 預算的 category_ids 是以逗號串起來的字串 */
function splitCategoryIds(value: string): string[] {
  return value ? value.split(",") : [];
}

/** 把 category_ids 內的舊 id 換成新 id，並去重（保留原有順序） */
function replaceCategoryId(value: string, fromId: string, toId: string): string {
  return [
    ...new Set(
      splitCategoryIds(value).map((cid) => (cid === fromId ? toId : cid)),
    ),
  ].join(",");
}

// 搬移用的 payload：只換分類，其他欄位照搬。用 *Payload 型別約束，欄位漏寫時 type-check 會擋下。
function toTransactionPayload(
  t: Transaction,
  category_id: string,
): TransactionPayload {
  return {
    id: t.id,
    user_id: t.user_id,
    category_id,
    type: t.type,
    amount: t.amount,
    note: t.note,
    date: t.date,
  };
}

// 伺服器 PUT 缺 is_active 時會當成 1，所以已停用的項目一定要帶上，避免被搬移意外啟用
function toRecurringTransactionPayload(
  t: RecurringTransaction,
  category_id: string,
): RecurringTransactionPayload {
  return {
    id: t.id,
    user_id: t.user_id,
    category_id,
    type: t.type,
    amount: t.amount,
    note: t.note,
    recurrence_type: t.recurrence_type,
    recurrence_day: t.recurrence_day,
    is_active: t.is_active,
  };
}

function toBudgetPayload(b: Budget, category_ids: string): BudgetPayload {
  return {
    id: b.id,
    user_id: b.user_id,
    name: b.name,
    type: b.type,
    goal: b.goal,
    month_key: b.month_key,
    category_ids,
  };
}

function toRecurringBudgetPayload(
  b: RecurringBudget,
  category_ids: string,
): RecurringBudgetPayload {
  return {
    id: b.id,
    user_id: b.user_id,
    name: b.name,
    type: b.type,
    goal: b.goal,
    category_ids,
    is_active: b.is_active,
    recurrence_type: b.recurrence_type ?? "MONTHLY",
    recurrence_day: b.recurrence_day ?? 1,
  };
}

/** 搬移產生的同步項目：每筆實體一次 PUT，base_version 與 snapshot 取搬移前的狀態 */
function toMoveQueueItem(
  entity_type: SyncQueueItem["entity_type"],
  before: { id: string; version: number },
  payload: object,
  created_at: number,
): SyncQueueItem {
  return {
    mutation_id: crypto.randomUUID(),
    entity_type,
    entity_id: before.id,
    action: "PUT",
    payload: JSON.stringify(payload),
    base_version: before.version,
    snapshot_before: JSON.stringify(before),
    created_at,
  };
}

export const useCategoryStore = defineStore("category", () => {
  // 資料來源是 transactionStore / assetStore 各自持有的分類清單；
  // 這個 store 只放動作，每個動作結束後重新載入它們。
  const transactionStore = useTransactionStore();
  const assetStore = useAssetStore();
  const budgetStore = useBudgetStore();
  const recurringStore = useRecurringStore();

  async function reloadCategories(): Promise<void> {
    await Promise.all([
      transactionStore.loadCategories(),
      assetStore.loadCategories(),
    ]);
  }

  /** 該使用者、該類型、未刪除的分類（已依 sortOrder、id 排序） */
  async function getActiveByType(
    userId: string,
    type: EntryType,
  ): Promise<Category[]> {
    const all = await categoryRepository.getAll();
    return all.filter(
      (c) => c.user_id === userId && c.type === type && !c.is_deleted,
    );
  }

  // ── 檢查用 ─────────────────────────────────────────────────

  /** 「其他」（支出、收入）不可刪除、不可改名 */
  function isLockedCategory(category: Pick<Category, "name" | "type">): boolean {
    return category.type !== "ASSET" && category.name === LOCKED_CATEGORY_NAME;
  }

  /** 同使用者、同類型、未刪除是否已有同名分類（名稱會先 trim） */
  async function isNameTaken(
    type: EntryType,
    name: string,
    excludeId?: string,
  ): Promise<boolean> {
    const user = await userRepository.get();
    const userId = user?.id || "";
    const trimmed = name.trim();
    const list = await getActiveByType(userId, type);
    return list.some((c) => c.id !== excludeId && c.name === trimmed);
  }

  /**
   * 分類的關聯統計（刪除、搬移、編輯頁判斷能否搬移共用）。
   * 各表只有 id 索引，所以各掃一次；只在按下刪除、進入編輯頁或搬移頁時呼叫。
   */
  async function getUsage(id: string): Promise<CategoryUsage> {
    const [transactions, recurringTransactions, budgets, recurringBudgets, assets] =
      await Promise.all([
        transactionRepository.getAll(),
        recurringTransactionRepository.getAll(),
        budgetRepository.getAll(),
        recurringBudgetRepository.getAll(),
        assetRepository.getAll(),
      ]);

    const txnCount = transactions.filter(
      (t) => !t.is_deleted && t.category_id === id,
    ).length;
    const recurringTxnCount = recurringTransactions.filter(
      (t) => !t.is_deleted && t.category_id === id,
    ).length;
    const budgetCount = budgets.filter(
      (b) => !b.is_deleted && splitCategoryIds(b.category_ids).includes(id),
    ).length;
    const recurringBudgetCount = recurringBudgets.filter(
      (b) => !b.is_deleted && splitCategoryIds(b.category_ids).includes(id),
    ).length;
    const assetNames = [
      ...new Set(
        assets
          .filter((a) => !a.is_deleted && a.category_id === id)
          .map((a) => a.name),
      ),
    ];

    const movableCount =
      txnCount + recurringTxnCount + budgetCount + recurringBudgetCount;
    return {
      transactions: txnCount,
      recurringTransactions: recurringTxnCount,
      budgets: budgetCount,
      recurringBudgets: recurringBudgetCount,
      assetNames,
      movableCount,
      hasAny: movableCount > 0 || assetNames.length > 0,
    };
  }

  // ── 新增、編輯、刪除 ───────────────────────────────────────

  /** 新增分類並加入同步佇列；icon、color 必填（沒有自動挑選） */
  async function addCategory({
    type,
    name,
    icon,
    color,
  }: {
    type: EntryType;
    name: string;
    icon: string;
    color: string;
  }): Promise<void> {
    const trimmed = name.trim();
    if (!trimmed) throw new Error("分類名稱不可為空");
    if (!icon || !color) throw new Error("請選擇 icon 與顏色");

    const user = await userRepository.get();
    const user_id = user?.id || "";
    if (await isNameTaken(type, trimmed)) throw new Error("已有同名分類");

    const existing = await getActiveByType(user_id, type);
    const sortOrder = existing.reduce((max, c) => Math.max(max, c.sortOrder), 0) + 1;

    const category: Category = {
      id: crypto.randomUUID(),
      user_id,
      name: trimmed,
      type,
      sortOrder,
      icon,
      color,
      version: 1,
      is_deleted: 0,
    };

    await categoryRepository.upsert(category);
    await syncQueueRepository.add({
      mutation_id: crypto.randomUUID(),
      entity_type: "CAT",
      entity_id: category.id,
      action: "POST",
      payload: JSON.stringify(toCategoryPayload(category)),
      base_version: 0,
      snapshot_before: null,
      created_at: Date.now(),
    });

    await reloadCategories();
  }

  /** 更新分類的名稱、icon、color（type 不可變更）並加入同步佇列 */
  async function updateCategory({
    id,
    name,
    icon,
    color,
  }: {
    id: string;
    name: string;
    icon: string;
    color: string;
  }): Promise<void> {
    const existing = await categoryRepository.getById(id);
    if (!existing || existing.is_deleted) throw new Error("Category not found");

    const trimmed = name.trim();
    if (!trimmed) throw new Error("分類名稱不可為空");
    if (!icon || !color) throw new Error("請選擇 icon 與顏色");
    if (isLockedCategory(existing) && trimmed !== existing.name) {
      throw new Error("「其他」不可改名");
    }
    if (await isNameTaken(existing.type, trimmed, id)) {
      throw new Error("已有同名分類");
    }

    const updated: Category = {
      ...existing,
      name: trimmed,
      icon,
      color,
      // 本地版本先 +1：離線連續編輯同一分類時，後一筆的 base_version 才不會落後
      version: existing.version + 1,
    };

    await categoryRepository.upsert(updated);
    await syncQueueRepository.add({
      mutation_id: crypto.randomUUID(),
      entity_type: "CAT",
      entity_id: id,
      action: "PUT",
      payload: JSON.stringify(toCategoryPayload(updated)),
      base_version: existing.version,
      snapshot_before: JSON.stringify(existing),
      created_at: Date.now(),
    });

    await reloadCategories();
  }

  /** 軟刪除分類並加入同步佇列；「其他」不可刪，有關聯資料時一律不可刪 */
  async function deleteCategory(id: string): Promise<void> {
    const existing = await categoryRepository.getById(id);
    if (!existing || existing.is_deleted) throw new Error("Category not found");
    if (isLockedCategory(existing)) throw new Error("「其他」不可刪除");

    const usage = await getUsage(id);
    if (usage.hasAny) throw new Error("分類仍有關聯資料，請先搬移或處理");

    await categoryRepository.upsert({
      ...existing,
      is_deleted: 1,
      version: existing.version + 1,
    });
    await syncQueueRepository.add({
      mutation_id: crypto.randomUUID(),
      entity_type: "CAT",
      entity_id: id,
      action: "DELETE",
      payload: null,
      base_version: existing.version,
      snapshot_before: JSON.stringify(existing),
      created_at: Date.now(),
    });

    await reloadCategories();
  }

  // ── 排序 ───────────────────────────────────────────────────

  /**
   * 依 orderedIds 重編該類型的 sort_order 為 1…N，
   * 只對 sort_order 實際改變的分類產生 PUT，並在同一個交易內寫完。
   */
  async function reorderCategories(
    type: EntryType,
    orderedIds: string[],
  ): Promise<void> {
    const user = await userRepository.get();
    const current = await getActiveByType(user?.id || "", type);
    const byId = new Map(current.map((c) => [c.id, c]));

    // orderedIds 之外（理論上不會有）的分類接在後面，維持原有次序
    const ordered = [
      ...orderedIds.map((id) => byId.get(id)).filter((c): c is Category => !!c),
      ...current.filter((c) => !orderedIds.includes(c.id)),
    ];

    const changed: Category[] = [];
    const queueItems: SyncQueueItem[] = [];
    const now = Date.now();

    ordered.forEach((category, index) => {
      const sortOrder = index + 1;
      if (category.sortOrder === sortOrder) return;
      const updated: Category = {
        ...category,
        sortOrder,
        version: category.version + 1,
      };
      changed.push(updated);
      queueItems.push({
        mutation_id: crypto.randomUUID(),
        entity_type: "CAT",
        entity_id: category.id,
        action: "PUT",
        payload: JSON.stringify(toCategoryPayload(updated)),
        base_version: category.version,
        snapshot_before: JSON.stringify(category),
        created_at: now,
      });
    });

    if (changed.length === 0) return;

    await categoryBatchRepository.saveReorder(changed, queueItems);
    await reloadCategories();
  }

  // ── 搬移 ───────────────────────────────────────────────────

  /**
   * 把 fromId 底下的交易、固定交易、預算、固定預算全部改指向 toId。
   * 資產不在此列（資產是一串歷史快照，須逐筆修改）。
   * 每筆各一次 PUT，與實體一起在同一個交易內寫完。
   */
  async function moveCategory(fromId: string, toId: string): Promise<void> {
    if (fromId === toId) throw new Error("來源與目標分類相同");
    const [from, to] = await Promise.all([
      categoryRepository.getById(fromId),
      categoryRepository.getById(toId),
    ]);
    if (!from || from.is_deleted) throw new Error("來源分類不存在");
    if (!to || to.is_deleted) throw new Error("目標分類不存在");
    if (from.type !== to.type) throw new Error("只能搬移到同類型的分類");
    if (from.type === "ASSET") throw new Error("資產分類不提供搬移");

    const [transactions, recurringTransactions, budgets, recurringBudgets] =
      await Promise.all([
        transactionRepository.getAll(),
        recurringTransactionRepository.getAll(),
        budgetRepository.getAll(),
        recurringBudgetRepository.getAll(),
      ]);

    const queueItems: SyncQueueItem[] = [];
    const now = Date.now();

    const movedTransactions = transactions
      .filter((t) => !t.is_deleted && t.category_id === fromId)
      .map((t) => {
        queueItems.push(
          toMoveQueueItem("TXN", t, toTransactionPayload(t, toId), now),
        );
        return { ...t, category_id: toId, version: t.version + 1 };
      });

    const movedRecurringTransactions = recurringTransactions
      .filter((t) => !t.is_deleted && t.category_id === fromId)
      .map((t) => {
        queueItems.push(
          toMoveQueueItem(
            "RTXN",
            t,
            toRecurringTransactionPayload(t, toId),
            now,
          ),
        );
        return { ...t, category_id: toId, version: t.version + 1 };
      });

    const movedBudgets = budgets
      .filter(
        (b) => !b.is_deleted && splitCategoryIds(b.category_ids).includes(fromId),
      )
      .map((b) => {
        const category_ids = replaceCategoryId(b.category_ids, fromId, toId);
        queueItems.push(
          toMoveQueueItem("BGT", b, toBudgetPayload(b, category_ids), now),
        );
        return { ...b, category_ids, version: b.version + 1 };
      });

    const movedRecurringBudgets = recurringBudgets
      .filter(
        (b) => !b.is_deleted && splitCategoryIds(b.category_ids).includes(fromId),
      )
      .map((b) => {
        const category_ids = replaceCategoryId(b.category_ids, fromId, toId);
        queueItems.push(
          toMoveQueueItem(
            "RBGT",
            b,
            toRecurringBudgetPayload(b, category_ids),
            now,
          ),
        );
        return { ...b, category_ids, version: b.version + 1 };
      });

    if (queueItems.length === 0) return;

    await categoryBatchRepository.saveMove({
      transactions: movedTransactions,
      recurringTransactions: movedRecurringTransactions,
      budgets: movedBudgets,
      recurringBudgets: movedRecurringBudgets,
      queueItems,
    });

    // 搬移動到交易、預算、固定項目，需要連同分類一起重新載入
    await Promise.all([
      reloadCategories(),
      transactionStore.loadTransactions(),
      budgetStore.loadBudgets(),
      recurringStore.loadRecurringTransactions(),
      recurringStore.loadRecurringBudgets(),
    ]);
  }

  return {
    // checks
    isLockedCategory,
    isNameTaken,
    getUsage,
    // actions
    addCategory,
    updateCategory,
    deleteCategory,
    reorderCategories,
    moveCategory,
  };
});
