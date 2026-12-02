/// <reference path="./types.d.ts" />

/**
 * Shared type definitions for the functions layer
 */

// ============================================
// Environment & Context Types
// ============================================

export interface Env {
  DB: D1Database;
  /**
   * Cloudflare Access（Zero Trust）簽發 Cf-Access-Jwt-Assertion 時使用的
   * team domain（值本身已包含 `https://`，例如
   * `https://your-team.cloudflareaccess.com`），用來組出驗證簽章用的 JWKS
   * 網址：`${ACCESS_TEAM_DOMAIN}/cdn-cgi/access/certs`。
   * 只有 functions/api/auth/login.ts 會用到。一般環境變數（非 secret）。
   */
  ACCESS_TEAM_DOMAIN?: string;
  /**
   * 這個 Access Application 的 Audience (AUD) Tag，驗證 Cf-Access-Jwt-Assertion
   * 時要比對的 `aud`，確保 token 是發給這個 Application 的。
   * 只有 functions/api/auth/login.ts 會用到。一般環境變數（非 secret）。
   */
  ACCESS_AUD?: string;
  /**
   * `common_name`（Service Token 名稱，格式為 `<Client ID>.access`）→ email
   * 的對照表，JSON 字串形式，例如
   * `{"e367826f93b8d71185e03fe518aff3b4.access": "alice@example.com"}`。
   * 只有 functions/api/auth/login.ts 會用到。Client Id 本身不是敏感資訊，
   * 所以是一般環境變數（非 secret）。
   */
  SERVICE_IDENTITY_MAP?: string;
  /**
   * 用來簽發 / 驗證 access token 與 refresh token 的共用密鑰，兩種 token
   * 靠 payload 裡的 `type` 欄位互相區分。是 secret，務必透過
   * `wrangler pages secret put APP_JWT_SECRET` 設定，不要寫進版控。
   */
  APP_JWT_SECRET?: string;
  OPENROUTER_API_KEY?: string;
  OPENROUTER_MODEL?: string;
}

export interface AuthContext extends Record<string, unknown> {
  email: string;
  userId: string;
}

export interface ServiceContext {
  userId: string;
  userEmail: string;
  DB: D1Database;
}

// ============================================
// Entity Types
// ============================================

/**
 * Supported entity types in the sync system
 * - CAT: Category
 * - TXN: Transaction
 * - SHR: User Share
 * - BGT: Budget
 * - RTXN: Recurring Transaction
 * - RBGT: Recurring Budget
 * - AST: Asset
 */
export type EntityType =
  | "CAT"
  | "TXN"
  | "SHR"
  | "BGT"
  | "RTXN"
  | "RBGT"
  | "AST";

/**
 * Supported action types for sync operations
 */
export type ActionType = "PUT" | "DELETE" | "POST";

/**
 * 分類的帳目類型。ASSET 只用來標記「資產分類」這個群組，
 * 交易 (Transaction) / 固定交易 (RecurringTransaction) 不會、也不應該用 ASSET，
 * 那兩處請改用 isValidTransactionEntryType 驗證，避免誤放行。
 */
export type EntryType = "EXPENSE" | "INCOME" | "ASSET";

// ============================================
// User Entities
// ============================================

export interface User {
  id: string;
  email: string;
  created_at: string;
  updated_at: string;
}

export interface UserShare {
  id: string;
  sender_id: string;
  sender_email: string;
  receiver_id: string;
  receiver_email: string;
  status: string;
  version: number;
  is_deleted: number;
}

// ============================================
// Data Entities
// ============================================

export interface Category {
  id: string;
  user_id: string;
  name: string;
  type: string;
  sort_order: number;
  icon: string | null;
  color: string | null;
  version: number;
  is_deleted: number;
}

export interface Transaction {
  id: string;
  user_id: string;
  category_id: string;
  type: string;
  amount: number;
  note: string | null;
  date: number;
  version: number;
  is_deleted: number;
}

export interface Budget {
  id: string;
  user_id: string;
  name: string;
  type: string;
  goal: number;
  month_key: string;
  category_ids: string;
  version: number;
  is_deleted: number;
}

export interface RecurringTransaction {
  id: string;
  user_id: string;
  category_id: string;
  type: string;
  amount: number;
  note: string | null;
  recurrence_type: "MONTHLY" | "WEEKLY";
  recurrence_day: number;
  is_active: number;
  last_executed_at: string | null;
  version: number;
  is_deleted: number;
}

export interface RecurringBudget {
  id: string;
  user_id: string;
  name: string;
  type: string;
  goal: number;
  category_ids: string;
  is_active: number;
  recurrence_type: string;
  recurrence_day: number;
  last_executed_at: string | null;
  version: number;
  is_deleted: number;
}

export interface Asset {
  id: string;
  user_id: string;
  category_id: string;
  name: string;
  amount: number;
  date: number;
  created_at: number;
  version: number;
  is_deleted: number;
}

// ============================================
// Sync Types
// ============================================

export interface SyncEvent {
  id: number;
  user_id: string;
  mutation_id: string;
  entity_type: string;
  entity_id: string;
  payload: string | null;
  created_at: string;
}

export interface SyncRequest {
  last_cursor: number;
  push_commands?: PushCommand[];
  user?: { id: string; email: string } | null;
}

export interface PushCommand {
  mutation_id: string;
  entity_type: EntityType;
  entity_id: string;
  action: ActionType;
  base_version: number;
  payload?: unknown;
}

export interface PushResult {
  mutation_id: string;
  status: "OK" | "ERROR" | "SKIPPED";
  version?: number | null;
  error_code?: string | null;
  error_message?: string | null;
}

export interface PullEvent {
  id: number;
  mutation_id: string;
  entity_type: EntityType;
  entity_id: string;
  action: ActionType;
  version: number;
  payload?: string | null;
}

// ============================================
// Utility Types
// ============================================

export type EntityHandler = (
  event: PushCommand,
  context: ServiceContext,
) => Promise<PushResult>;

// ============================================
// AI Quick Entry (Drafts) Types
// ============================================

export interface AiRawDraft {
  note: string;
  amount: number;
  category_name: string | null;
  date: string | null; // "YYYY-MM-DD" 或 null
}

export interface ExpenseDraft {
  draft_id: string;
  note: string;
  amount: number;
  category_id: string | null;
  date: number; // unix ms
}

export interface DraftRequest {
  raw_text: string;
}

export interface DraftResponse {
  drafts: ExpenseDraft[];
}
