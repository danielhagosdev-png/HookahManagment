import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

import Layout         from './components/Layout.jsx';
import CustomerLayout from './components/CustomerLayout.jsx';
import AdminLayout    from './components/AdminLayout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';

// ── Always-eager (on the critical path, tiny bundles) ─────────────────────
import Login    from './pages/Login.jsx';
import CallWaiter from './pages/CallWaiter.jsx';
import PublicMenu from './pages/PublicMenu.jsx';
import Welcome    from './pages/Welcome.jsx';

// ── Lazy: staff app ────────────────────────────────────────────────────────
const Tables        = lazy(() => import('./pages/Tables.jsx'));
const TableDetail   = lazy(() => import('./pages/TableDetail.jsx'));
const OrderBoard    = lazy(() => import('./pages/OrderBoard.jsx'));
const MyDashboard   = lazy(() => import('./pages/MyDashboard.jsx'));
const MenuAdmin     = lazy(() => import('./pages/MenuAdmin.jsx'));
const StaffAdmin    = lazy(() => import('./pages/StaffAdmin.jsx'));
const ReportsAdmin  = lazy(() => import('./pages/ReportsAdmin.jsx'));
const InventoryAdmin = lazy(() => import('./pages/InventoryAdmin.jsx'));

// ── Lazy: customer site ────────────────────────────────────────────────────
const Landing        = lazy(() => import('./pages/customer/Landing.jsx'));
const CustomerMenu   = lazy(() => import('./pages/customer/Menu.jsx'));
const CustomerOrder  = lazy(() => import('./pages/customer/Order.jsx'));
const OrderConfirmed = lazy(() => import('./pages/customer/OrderConfirmed.jsx'));
const LoyaltyPortal  = lazy(() => import('./pages/customer/LoyaltyPortal.jsx'));

// ── Lazy: admin dashboard ──────────────────────────────────────────────────
const AdminDashboard      = lazy(() => import('./pages/admin/Dashboard.jsx'));
const AdminEmployees      = lazy(() => import('./pages/admin/Employees.jsx'));
const AdminCustomers      = lazy(() => import('./pages/admin/Customers.jsx'));
const AdminSuppliers      = lazy(() => import('./pages/admin/Suppliers.jsx'));
const AdminReservations   = lazy(() => import('./pages/admin/Reservations.jsx'));
const AdminExpenses       = lazy(() => import('./pages/admin/Expenses.jsx'));
const AdminLeaves         = lazy(() => import('./pages/admin/Leaves.jsx'));
const AdminAttendance     = lazy(() => import('./pages/admin/AttendanceAdmin.jsx'));
const AdminReports        = lazy(() => import('./pages/admin/Reports.jsx'));
const AdminSettings       = lazy(() => import('./pages/admin/Settings.jsx'));
const AdminEquipment      = lazy(() => import('./pages/admin/Equipment.jsx'));
const AdminEquipmentHealth = lazy(() => import('./pages/admin/EquipmentHealth.jsx'));
const AdminDeliveries     = lazy(() => import('./pages/admin/Deliveries.jsx'));
const AdminIncidents      = lazy(() => import('./pages/admin/Incidents.jsx'));
const AdminAuditLog       = lazy(() => import('./pages/admin/AuditLog.jsx'));
const AdminChecklists     = lazy(() => import('./pages/admin/Checklists.jsx'));
const AdminUniforms       = lazy(() => import('./pages/admin/Uniforms.jsx'));
const AdminPayroll        = lazy(() => import('./pages/admin/Payroll.jsx'));
const AdminSalaryReport   = lazy(() => import('./pages/admin/SalaryReport.jsx'));
const AdminWaiterPerformance = lazy(() => import('./pages/admin/WaiterPerformance.jsx'));
const AdminFeedback       = lazy(() => import('./pages/admin/Feedback.jsx'));
const AdminLoyalty        = lazy(() => import('./pages/admin/Loyalty.jsx'));
const AdminDailySummary   = lazy(() => import('./pages/admin/DailySummary.jsx'));
const AdminFloorLayout    = lazy(() => import('./pages/admin/FloorLayout.jsx'));
const AdminWashrooms      = lazy(() => import('./pages/admin/Washrooms.jsx'));
const AdminCleaning       = lazy(() => import('./pages/admin/CleaningZones.jsx'));
const AdminInventoryAdmin = lazy(() => import('./pages/InventoryAdmin.jsx'));
const NotificationSettings = lazy(() => import('./pages/admin/NotificationSettings.jsx'));
const AdminQuickGuide     = lazy(() => import('./pages/admin/QuickGuidePage.jsx'));

// ── Suspense fallback ─────────────────────────────────────────────────────
function PageSpinner() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: '#0f172a' }}>
      <div style={{ width: 36, height: 36, border: '3px solid #1e293b', borderTopColor: '#c9a227', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

export default function App() {
  return (
    <Suspense fallback={<PageSpinner />}>
      <Routes>
        {/* Standalone welcome / marketing landing page */}
        <Route path="/welcome" element={<Welcome />} />

        {/* Public customer-facing site */}
        <Route element={<CustomerLayout />}>
          <Route index               element={<Landing />} />
          <Route path="menu"         element={<CustomerMenu />} />
          <Route path="order"        element={<CustomerOrder />} />
          <Route path="order/confirmed" element={<OrderConfirmed />} />
        </Route>

        {/* Customer loyalty portal (no layout — standalone page) */}
        <Route path="/loyalty" element={<LoyaltyPortal />} />

        {/* Public call-waiter page (no layout, no auth) */}
        <Route path="/call" element={<CallWaiter />} />

        {/* Staff login (no layout) */}
        <Route path="/login" element={<Login />} />

        {/* Public digital menu — no auth, no layout */}
        <Route path="/menu" element={<PublicMenu />} />

        {/* Staff app (floor — top-nav layout) */}
        <Route
          path="/staff"
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index           element={<Navigate to="/staff/tables" replace />} />
          <Route path="tables"          element={<Tables />} />
          <Route path="tables/:tableId" element={<TableDetail />} />
          <Route path="board"           element={<OrderBoard />} />
          <Route path="me"              element={<MyDashboard />} />
          <Route
            path="admin/menu"
            element={
              <ProtectedRoute role="manager">
                <MenuAdmin />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin/staff"
            element={
              <ProtectedRoute role="manager">
                <StaffAdmin />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin/reports"
            element={
              <ProtectedRoute role="manager">
                <ReportsAdmin />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin/inventory"
            element={
              <ProtectedRoute role="manager">
                <InventoryAdmin />
              </ProtectedRoute>
            }
          />
        </Route>

        {/* Internal management dashboard (sidebar layout) — manager + admin */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute role="manager">
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index               element={<AdminDashboard />} />
          <Route path="employees"    element={<AdminEmployees />} />
          <Route path="customers"    element={<AdminCustomers />} />
          <Route path="suppliers"    element={<AdminSuppliers />} />
          <Route path="reservations" element={<AdminReservations />} />
          <Route path="expenses"     element={<AdminExpenses />} />
          <Route path="leaves"       element={<AdminLeaves />} />
          <Route path="attendance"   element={<AdminAttendance />} />
          <Route path="reports"      element={<AdminReports />} />
          <Route path="inventory"    element={<AdminInventoryAdmin />} />
          <Route path="washrooms"    element={<AdminWashrooms />} />
          <Route path="cleaning"     element={<AdminCleaning />} />
          <Route path="floor-layout" element={<AdminFloorLayout />} />
          <Route path="equipment"        element={<AdminEquipment />} />
          <Route path="equipment-health" element={<AdminEquipmentHealth />} />
          <Route path="deliveries"    element={<AdminDeliveries />} />
          <Route path="incidents"     element={<AdminIncidents />} />
          <Route path="checklists"    element={<AdminChecklists />} />
          <Route path="audit"         element={<AdminAuditLog />} />
          <Route path="settings"      element={<AdminSettings />} />
          <Route path="payroll"            element={<AdminPayroll />} />
          <Route path="salary-report"      element={<AdminSalaryReport />} />
          <Route path="waiter-performance" element={<AdminWaiterPerformance />} />
          <Route path="employees/:staffId/uniforms" element={<AdminUniforms />} />
          <Route path="feedback" element={<AdminFeedback />} />
          <Route path="loyalty"        element={<AdminLoyalty />} />
          <Route path="daily-summary"  element={<AdminDailySummary />} />
          <Route path="quick-guide"   element={<AdminQuickGuide />} />
        </Route>

        <Route path="*" element={<Navigate to="/welcome" replace />} />
      </Routes>
    </Suspense>
  );
}
