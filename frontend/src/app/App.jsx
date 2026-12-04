import { lazy } from "react";
import { RoutePage } from "./routing/RoutePage";
import { LanguageProvider } from "../shared/lib/i18n/language";
import { Route, Routes } from "react-router";
import { ThemeProvider } from "../shared/lib/theme";
import { ToastProvider } from "../shared/ui/organisms/ToastProvider";
import { AuthProvider } from "../entities/session/model/AuthProvider";
import { Protected, GuestOnly, HomeRoute } from "./routing/RouteGuards";
import { LandingPage } from "../pages/landing/LandingPage";

const LoginPage = lazy(() => import("../pages/auth/LoginPage").then(module => ({ default: module.LoginPage })));
const RegisterPage = lazy(() => import("../pages/auth/RegisterPage").then(module => ({ default: module.RegisterPage })));
const DashboardPage = lazy(() => import("../pages/workspace/DashboardPage").then(module => ({ default: module.DashboardPage })));
const FinanceDetailsPage = lazy(() => import("../pages/workspace/FinanceDetailsPage").then(module => ({ default: module.FinanceDetailsPage })));
const FinanceTripPickerPage = lazy(() => import("../pages/workspace/FinanceTripPickerPage").then(module => ({ default: module.FinanceTripPickerPage })));
const TripListPage = lazy(() => import("../pages/trips/TripListPage").then(module => ({ default: module.TripListPage })));
const TripCreatePage = lazy(() => import("../pages/trips/TripCreatePage").then(module => ({ default: module.TripCreatePage })));
const TripDetailPage = lazy(() => import("../pages/trips/TripDetailPage").then(module => ({ default: module.TripDetailPage })));
const TripEditPage = lazy(() => import("../pages/trips/TripEditPage").then(module => ({ default: module.TripEditPage })));
const TripJoinPage = lazy(() => import("../pages/trips/TripJoinPage").then(module => ({ default: module.TripJoinPage })));
const NotFoundPage = lazy(() => import("../pages/workspace/PlaceholderPage").then(module => ({ default: module.NotFoundPage })));
const AdminDashboardPage = lazy(() => import("../pages/admin/AdminAccountsPage").then(module => ({ default: module.AdminDashboardPage })));
const AdminUsersPage = lazy(() => import("../pages/admin/AdminAccountsPage").then(module => ({ default: module.AdminUsersPage })));
const AdminUserDetailPage = lazy(() => import("../pages/admin/AdminUserDetailPage").then(module => ({ default: module.AdminUserDetailPage })));
const ProfilePage = lazy(() => import("../pages/workspace/ProfilePage").then(module => ({ default: module.ProfilePage })));
const UIShowcasePage = lazy(() => import("../pages/workspace/UIShowcasePage").then(module => ({ default: module.UIShowcasePage })));
const AppLayout = lazy(() => import("../widgets/app-shell/AppLayout").then(module => ({ default: module.AppLayout })));
const AdminLayout = lazy(() => import("../widgets/app-shell/AdminLayout").then(module => ({ default: module.AdminLayout })));

/** Role-guarded user and Admin workspaces use separate APIs. */
export function App() {
    return (<LanguageProvider><ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<HomeRoute>
                  <LandingPage />
                </HomeRoute>}/>
            <Route path="/login" element={<GuestOnly>
                  <RoutePage key="LoginPage"><LoginPage /></RoutePage>
                </GuestOnly>}/>
            <Route path="/register" element={<GuestOnly>
                  <RoutePage key="RegisterPage"><RegisterPage /></RoutePage>
                </GuestOnly>}/>
            <Route element={<Protected role="user"/>}>
              <Route path="/app" element={<RoutePage key="AppLayout" animateContent={false}><AppLayout /></RoutePage>}>
                <Route index element={<RoutePage key="DashboardPage"><DashboardPage /></RoutePage>}/>
                <Route path="trips" element={<RoutePage key="TripListPage"><TripListPage /></RoutePage>}/>
                <Route path="trips/new" element={<RoutePage key="TripCreatePage"><TripCreatePage /></RoutePage>}/>
                <Route path="trips/join" element={<RoutePage key="TripJoinPage"><TripJoinPage /></RoutePage>}/>
                <Route path="trips/:tripId/edit" element={<RoutePage key="TripEditPage"><TripEditPage /></RoutePage>}/>
                <Route path="trips/:tripId/*" element={<RoutePage key="TripDetailPage"><TripDetailPage /></RoutePage>}/>
                <Route path="finance" element={<RoutePage key="FinanceTripPickerPage"><FinanceTripPickerPage /></RoutePage>}/>
                <Route path="finance/details/:category" element={<RoutePage key="FinanceDetailsPage"><FinanceDetailsPage /></RoutePage>}/>
                <Route path="profile" element={<RoutePage key="ProfilePage"><ProfilePage /></RoutePage>}/>
                {import.meta.env.DEV && <Route path="ui-preview" element={<RoutePage key="UIShowcasePage"><UIShowcasePage /></RoutePage>}/>}
              </Route>
            </Route>
            <Route element={<Protected role="admin"/>}>
              <Route path="/admin" element={<RoutePage key="AdminLayout" animateContent={false}><AdminLayout /></RoutePage>}>
                <Route index element={<RoutePage key="AdminDashboardPage"><AdminDashboardPage /></RoutePage>}/>
                <Route path="users" element={<RoutePage key="AdminUsersPage"><AdminUsersPage /></RoutePage>}/>
                <Route path="users/:userId" element={<RoutePage key="AdminUserDetailPage"><AdminUserDetailPage /></RoutePage>}/>
                <Route path="profile" element={<RoutePage key="ProfilePageAdmin"><ProfilePage admin /></RoutePage>}/>
              </Route>
            </Route>
            <Route path="*" element={<RoutePage key="NotFoundPage"><NotFoundPage /></RoutePage>}/>
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider></LanguageProvider>);
}
