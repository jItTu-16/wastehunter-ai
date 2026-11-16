// Compatibility re-exports. Pages live in their own modules so each surface can
// evolve without a single oversized file.
export { default as DashboardPage } from "./Dashboard";
export { default as InventoryPage } from "./Inventory";
export { default as SuggestionsPage } from "./Suggestions";
export { ActiveDonationsPage, HistoryPage } from "./Donations";
export { EmailDetailPage, EmailLogsPage } from "./Emails";
export { default as NotificationsPage } from "./Notifications";
export { default as NgosPage } from "./Ngos";
export { default as ProfilePage } from "./Profile";
