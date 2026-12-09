import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { ToastProvider } from './components/Toast.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { AgentConfigProvider } from './context/AgentConfigContext.jsx';
import ProtectedRoute from './routes/ProtectedRoute.jsx';
import AdminRoute from './routes/AdminRoute.jsx';

import Landing from './pages/Landing.jsx';
import Login from './pages/Login.jsx';
import PlanEvent from './pages/PlanEvent.jsx';
import AgentWorkspace from './pages/AgentWorkspace.jsx';
import PlanView from './pages/PlanView.jsx';
import MyPlans from './pages/MyPlans.jsx';

import AdminLayout from './pages/admin/AdminLayout.jsx';
import AdminLogin from './pages/admin/AdminLogin.jsx';
import Dashboard from './pages/admin/Dashboard.jsx';
import AllPlans from './pages/admin/AllPlans.jsx';
import Users from './pages/admin/Users.jsx';
import Templates from './pages/admin/Templates.jsx';
import AgentSettings from './pages/admin/AgentSettings.jsx';
import IssueAnalytics from './pages/admin/IssueAnalytics.jsx';

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <AgentConfigProvider>
            <BrowserRouter>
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
            </BrowserRouter>
          </AgentConfigProvider>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
