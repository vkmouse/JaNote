import { createRouter, createWebHistory } from "vue-router";
import ProfileView from "../views/ProfileView.vue";
import TransactionSummaryView from "../views/TransactionSummaryView.vue";
import TransactionView from "../views/TransactionView.vue";
import TransactionSearchView from "../views/TransactionSearchView.vue";
import TransactionEditView from "../views/TransactionEditView.vue";
import TransactionBudgetView from "../views/TransactionBudgetView.vue";
import TransactionRecurringView from "../views/TransactionRecurringView.vue";
import QuickEntryView from "../views/QuickEntryView.vue";
import AssetView from "../views/AssetView.vue";
import AssetTrendView from "../views/AssetTrendView.vue";
import AssetEditView from "../views/AssetEditView.vue";
import AssetSearchView from "../views/AssetSearchView.vue";
import CategoryManageView from "../views/CategoryManageView.vue";
import CategoryEditView from "../views/CategoryEditView.vue";
import CategoryMoveView from "../views/CategoryMoveView.vue";
import CategorySortView from "../views/CategorySortView.vue";


const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", redirect: "/transactions" },
    { path: "/profile", name: "profile", component: ProfileView },
    {
      path: "/transactions/summary",
      name: "transaction-summary",
      component: TransactionSummaryView,
    },
    {
      path: "/transactions",
      name: "transactions",
      component: TransactionView,
    },
    {
      path: "/transactions/search",
      name: "transaction-search",
      component: TransactionSearchView,
    },
    {
      path: "/transactions/quick-entry",
      name: "quick-entry",
      component: QuickEntryView,
    },
    {
      path: "/transactions/new",
      name: "transaction-new",
      component: TransactionEditView,
    },
    {
      path: "/transaction/:id/edit",
      name: "transaction-edit",
      component: TransactionEditView,
    },
    {
      path: "/transactions/budget",
      name: "budget",
      component: TransactionBudgetView,
    },
    {
      path: "/transactions/budget/new",
      name: "budget-new",
      component: TransactionEditView,
    },
    {
      path: "/transactions/budget/:id/edit",
      name: "budget-edit",
      component: TransactionEditView,
    },
    {
      path: "/transactions/recurring",
      name: "recurring",
      component: TransactionRecurringView,
    },
    {
      path: "/transactions/recurring/new",
      name: "recurring-new",
      component: TransactionEditView,
    },
    {
      path: "/transactions/recurring/:id/edit",
      name: "recurring-edit",
      component: TransactionEditView,
    },
    {
      path: "/transactions/budget/recurring/new",
      name: "budget-recurring-new",
      component: TransactionEditView,
    },
    {
      path: "/transactions/budget/recurring/:id/edit",
      name: "budget-recurring-edit",
      component: TransactionEditView,
    },
    { path: "/assets", name: "assets", component: AssetView },
    { path: "/assets/trend", name: "asset-trend", component: AssetTrendView },
    { path: "/assets/search", name: "asset-search", component: AssetSearchView },
    { path: "/assets/new", name: "asset-new", component: AssetEditView },
    { path: "/assets/:id/edit", name: "asset-edit", component: AssetEditView },
    { path: "/categories", name: "categories", component: CategoryManageView },
    { path: "/categories/new", name: "category-new", component: CategoryEditView },
    {
      path: "/categories/:id/edit",
      name: "category-edit",
      component: CategoryEditView,
    },
    {
      path: "/categories/:id/move",
      name: "category-move",
      component: CategoryMoveView,
    },
    {
      path: "/categories/:id/sort",
      name: "category-sort",
      component: CategorySortView,
    },
  ],
});

export default router;
