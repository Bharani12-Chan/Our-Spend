
import {
  BrowserRouter, Routes, Route, Navigate,
} from "react-router-dom";

import { Toaster } from "react-hot-toast";
import { MotionConfig } from "framer-motion";
import { HeartHandshake } from "lucide-react";

import {
  AppProvider, useApp,
} from "./context/AppContext";

import Layout from "./components/Layout";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Records from "./pages/Records";
import Insights from "./pages/Insights";
import Settings from "./pages/Settings";

function ApplicationRoutes() {
  const {
    user, loading, error, initialize,
  } = useApp();

  if (loading) {
    return (
      <div className="app-loader">
        <span className="brand-icon">
          <HeartHandshake size={32} />
        </span>
        <h2>ourspend.</h2>
        <div className="spinner" />
        <p>Preparing your shared workspace...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="app-loader">
        <h2>Unable to connect</h2>
        <p>{error}</p>
        <button className="btn btn-primary" onClick={initialize}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={user ? <Navigate to="/" replace /> : <Login />}
      />

      <Route
        path="/"
        element={user ? <Layout /> : <Navigate to="/login" replace />}
      >
        <Route index element={<Dashboard />} />
        <Route path="records" element={<Records />} />
        <Route path="insights" element={<Insights />} />
        <Route path="settings" element={<Settings />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AppProvider>
          <ApplicationRoutes />

          <Toaster
            position="top-right"
            toastOptions={{
              duration: 3500,
              style: {
                background: "var(--surface)",
                color: "var(--text)",
                border: "1px solid var(--border)",
                borderRadius: "14px",
              },
            }}
          />
        </AppProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}
