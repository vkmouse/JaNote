import { ref, computed } from "vue";
import { defineStore } from "pinia";
import { transactionRepository } from "../db/repositories/transactionRepository";
import { categoryRepository } from "../db/repositories/categoryRepository";
import { syncQueueRepository } from "../db/repositories/syncQueueRepository";
import { userRepository } from "../db/repositories/userRepository";
import { useUserStore } from "./userStore";
import type { Transaction, Category } from "../types";

export const useTransactionStore = defineStore("transaction", () => {
  const userStore = useUserStore();

  // ── State ──────────────────────────────────────────────────
  const transactions = ref<Transaction[]>([]);
  const categories = ref<Category[]>([]);

  // ── Computed ───────────────────────────────────────────────
  const visibleTransactions = computed(() =>
    transactions.value.filter(
      (t) => !t.is_deleted && t.user_id === userStore.activeUserId,
    ),
  );

  // 只包含收支分類；資產分類（type === "ASSET"）由 assetStore 自行管理，
  // 避免混進交易 / 預算 / 搜尋篩選等畫面的分類清單
  const visibleCategories = computed(() =>
    categories.value.filter(
      (c) =>
        !c.is_deleted &&
        c.type !== "ASSET" &&
        c.user_id === userStore.activeUserId,
    ),
  );

  // ── Actions ────────────────────────────────────────────────
  async function loadTransactions(): Promise<void> {
    transactions.value = await transactionRepository.getAll();
  }

  async function loadCategories(): Promise<void> {
    categories.value = await categoryRepository.getAll();
  }

  /** 依 id 找分類（含已刪除、含共享對象的分類） */
  function findCategory(id: string | null | undefined): Category | undefined {
    if (!id) return undefined;
    return categories.value.find((c) => c.id === id);
  }

  /** 顯示用的分類名稱：已刪除加註「（已刪除）」，找不到顯示「未知分類」 */
  function getCategoryDisplayName(id: string | null | undefined): string {
    const category = findCategory(id);
    if (!category) return "未知分類";
    return category.is_deleted ? `${category.name}（已刪除）` : category.name;
  }

  async function getTransactionById(
    id: string,
  ): Promise<Transaction | undefined> {
    return transactionRepository.getById(id);
  }

  /** 新增交易並加入同步佇列 */
  async function addTransaction({
    category_id,
    type,
    amount,
    note,
    date,
  }: {
    category_id: string;
    type: "EXPENSE" | "INCOME";
    amount: number;
    note: string;
    date: number;
  }): Promise<void> {
    const user = await userRepository.get();
    const user_id = user?.id || "";
    const id = crypto.randomUUID();

    const transaction: Transaction = {
      id,
      user_id,
      category_id,
      type,
      amount,
      note,
      date,
      version: 1,
      is_deleted: 0,
    };

    await transactionRepository.upsert(transaction);

    try {
      await syncQueueRepository.add({
        mutation_id: crypto.randomUUID(),
        entity_type: "TXN",
        entity_id: id,
        action: "POST",
        payload: JSON.stringify({
          id,
          user_id,
          category_id,
          type,
          amount,
          note,
          date,
        }),
        base_version: 0,
        snapshot_before: null,
        created_at: Date.now(),
      });
    } catch (e) {
      console.error("Failed to enqueue sync operation", e);
    }

    await loadTransactions();
  }

  /** 更新交易並加入同步佇列 */
  async function updateTransaction({
    id,
    category_id,
    type,
    amount,
    note,
    date,
  }: {
    id: string;
    category_id: string;
    type: "EXPENSE" | "INCOME";
    amount: number;
    note: string;
    date: number;
  }): Promise<void> {
    const user = await userRepository.get();
    const user_id = user?.id || "";

    const existingTransaction = await transactionRepository.getById(id);
    if (!existingTransaction) {
      throw new Error("Transaction not found");
    }

    const snapshot = JSON.stringify(existingTransaction);

    const updatedTransaction: Transaction = {
      ...existingTransaction,
      user_id,
      category_id,
      type,
      amount,
      note,
      date,
      version: existingTransaction.version + 1,
    };

    await transactionRepository.upsert(updatedTransaction);

    try {
      await syncQueueRepository.add({
        mutation_id: crypto.randomUUID(),
        entity_type: "TXN",
        entity_id: id,
        action: "PUT",
        payload: JSON.stringify({
          id,
          user_id,
          category_id,
          type,
          amount,
          note,
          date,
        }),
        base_version: existingTransaction.version,
        snapshot_before: snapshot,
        created_at: Date.now(),
      });
    } catch (e) {
      console.error("Failed to enqueue sync operation", e);
    }

    await loadTransactions();
  }

  /** 軟刪除交易並加入同步佇列 */
  async function deleteTransaction(id: string): Promise<void> {
    const transaction = await transactionRepository.getById(id);
    if (!transaction) {
      throw new Error("Transaction not found");
    }

    const snapshot = JSON.stringify(transaction);

    await transactionRepository.update(id, (current) => {
      if (!current) return null;
      return { ...current, is_deleted: 1, version: current.version + 1 };
    });

    await syncQueueRepository.add({
      mutation_id: crypto.randomUUID(),
      entity_type: "TXN",
      entity_id: id,
      action: "DELETE",
      payload: null,
      base_version: transaction.version,
      snapshot_before: snapshot,
      created_at: Date.now(),
    });

    await loadTransactions();
  }

  /** 清空所有交易（用於本機重置） */
  async function deleteAllTransactions(): Promise<void> {
    await transactionRepository.deleteAll();
    transactions.value = [];
  }

  /** 清空所有分類（用於本機重置） */
  async function deleteAllCategories(): Promise<void> {
    await categoryRepository.deleteAll();
    categories.value = [];
  }

  return {
    // state
    transactions,
    categories,
    visibleTransactions,
    visibleCategories,
    // actions
    loadTransactions,
    loadCategories,
    findCategory,
    getCategoryDisplayName,
    getTransactionById,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    deleteAllTransactions,
    deleteAllCategories,
  };
});
