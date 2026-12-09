import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { PageLoadingSkeleton } from './components/Skeletons.jsx';
import { ToastProvider } from './components/Toast.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { AgentConfigProvider } from './context/AgentConfigContext.jsx';
import ProtectedRoute from './routes/ProtectedRoute.jsx';
import AdminRoute from './routes/AdminRoute.jsx';

import Landing from './pages/Landing.jsx';

const Login = lazy(() => import('./pages/Login.jsx'));
const PlanEvent = lazy(() => import('./pages/PlanEvent.jsx'));
const AgentWorkspace = lazy(() => import('./pages/AgentWorkspace.jsx'));
const PlanView = lazy(() => import('./pages/PlanView.jsx'));
const MyPlans = lazy(() => import('./pages/MyPlans.jsx'));

const AdminLayout = lazy(() => import('./pages/admin/AdminLayout.jsx'));
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin.jsx'));
const Dashboard = lazy(() => import('./pages/admin/Dashboard.jsx'));
const AllPlans = lazy(() => import('./pages/admin/AllPlans.jsx'));
const Users = lazy(() => import('./pages/admin/Users.jsx'));
const Templates = lazy(() => import('./pages/admin/Templates.jsx'));
const AgentSettings = lazy(() => import('./pages/admin/AgentSettings.jsx'));
const IssueAnalytics = lazy(() => import('./pages/admin/IssueAnalytics.jsx'));

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <AgentConfigProvider>
            <BrowserRouter>
              <Suspense fallback={<PageLoadingSkeleton />}>
                <Routes>
                  <Route path="/" element={<Landing />} />
                  <Route path="/login" element={<Login />} />

                  <Route
                    path="/plan"
                    element={
                      <ProtectedRoute>
                        <PlanEvent />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/workspace"
                    element={
                      <ProtectedRoute>
                        <AgentWorkspace />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/plan/:id"
                    element={
                      <ProtectedRoute>
                        <PlanView />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/plans"
                    element={
                      <ProtectedRoute>
                        <MyPlans />
                      </ProtectedRoute>
                    }
                  />

                  <Route path="/admin/login" element={<AdminLogin />} />

                  <Route
                    path="/admin"
                    element={
                      <AdminRoute>
                        <AdminLayout />
                      </AdminRoute>
                    }
                  >
                    <Route index element={<Dashboard />} />
                    <Route path="plans" element={<AllPlans />} />
                    <Route path="users" element={<Users />} />
                    <Route path="templates" element={<Templates />} />
                    <Route path="agents" element={<AgentSettings />} />
                    <Route path="analytics" element={<IssueAnalytics />} />
                  </Route>

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </AgentConfigProvider>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
