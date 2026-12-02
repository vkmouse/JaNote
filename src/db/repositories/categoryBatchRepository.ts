import { db } from "../index";
import type {
  Budget,
  Category,
  RecurringBudget,
  RecurringTransaction,
  SyncQueueItem,
  Transaction,
} from "../../types";

/**
 * 分類管理需要「一次寫多張表」的操作。為了避免寫到一半被中斷，
 * 造成「實體已改、同步佇列沒有」的不一致，全部放在同一個 Dexie 交易內完成。
 * 既有 repository 都是單表，所以跨表的交易集中在這個檔案。
 */

/** 排序：一個交易寫 categories 與 sync_queue */
async function saveReorder(
  categories: Category[],
  queueItems: SyncQueueItem[],
): Promise<void> {
  await db.transaction("rw", db.categories, db.sync_queue, async () => {
    await db.categories.bulkPut(categories);
    await db.sync_queue.bulkPut(queueItems);
  });
}

/** 搬移：一個交易 bulkPut 四張實體表與 sync_queue */
async function saveMove(params: {
  transactions: Transaction[];
  recurringTransactions: RecurringTransaction[];
  budgets: Budget[];
  recurringBudgets: RecurringBudget[];
  queueItems: SyncQueueItem[];
}): Promise<void> {
  await db.transaction(
    "rw",
    [
      db.transactions,
      db.recurring_transactions,
      db.budgets,
      db.recurring_budgets,
      db.sync_queue,
    ],
    async () => {
      await db.transactions.bulkPut(params.transactions);
      await db.recurring_transactions.bulkPut(params.recurringTransactions);
      await db.budgets.bulkPut(params.budgets);
      await db.recurring_budgets.bulkPut(params.recurringBudgets);
      await db.sync_queue.bulkPut(params.queueItems);
    },
  );
}

export const categoryBatchRepository = {
  saveReorder,
  saveMove,
};
