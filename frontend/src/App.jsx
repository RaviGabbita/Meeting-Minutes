import { useState, useEffect, useCallback } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { KeyRound } from 'lucide-react';

import Sidebar from './components/Sidebar.jsx';
import SearchBar from './components/SearchBar.jsx';
import RightDrawer from './components/RightDrawer.jsx';
import { ToastContainer } from './components/Toast.jsx';

import WeeklyView from './views/WeeklyView.jsx';
import Dashboard from './views/Dashboard.jsx';
import NewMeetingForm from './views/NewMeetingForm.jsx';

import { useApiKey } from './hooks/useApiKey.js';

// ── React Query client ──────────────────────────────────────────
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

// ── Toasts ──────────────────────────────────────────────────────
let _toastId = 0;
function useToasts() {
  const [toasts, setToasts] = useState([]);
  const addToast = useCallback((t) => {
    const id = ++_toastId;
    setToasts((p) => [...p, { ...t, id }]);
  }, []);
  const dismiss = useCallback((id) => {
    setToasts((p) => p.filter((t) => t.id !== id));
  }, []);
  return { toasts, addToast, dismiss };
}

// ── Empty state shown when no key is connected ──────────────────
function NoKeyState() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center h-full text-center px-8"
    >
      <div className="w-20 h-20 rounded-2xl bg-accent-500/10 border border-accent-500/20 flex items-center justify-center mb-5">
        <KeyRound className="w-9 h-9 text-accent-400" />
      </div>
      <h2 className="text-xl font-bold text-gray-200 mb-2">Enter your API key to get started</h2>
      <p className="text-sm text-gray-500 max-w-sm leading-relaxed">
        Add your OpenAI API key in the left sidebar panel. It's sent with every request and never stored on the server.
      </p>
    </motion.div>
  );
}

// ── Overdue notification on load ────────────────────────────────
function OverdueNotifier({ isConnected, addToast }) {
  const [notified, setNotified] = useState(false);
  useEffect(() => {
    if (!isConnected || notified) return;
    import('./api/client.js').then(({ default: api }) => {
      api.get('/dashboard').then(({ data }) => {
        const overdueCount = data?.kpi?.overdue ?? 0;
        if (overdueCount > 0) {
          addToast({
            type: 'error',
            title: `${overdueCount} overdue action item${overdueCount > 1 ? 's' : ''}`,
            message: 'Some items are past their due date.',
            action: { label: 'View all', href: '/dashboard' },
          });
          setNotified(true);
        }
      }).catch(() => {});
    });
  }, [isConnected, notified, addToast]);
  return null;
}

// ── App shell ───────────────────────────────────────────────────
function AppShell() {
  const apiKeyState = useApiKey();
  const { toasts, addToast, dismiss } = useToasts();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [drawer, setDrawer] = useState({ open: false, type: null, data: null });

  const openDrawer = useCallback((state) => setDrawer(state), []);

  return (
    <div className="flex h-screen bg-gray-950 text-gray-100 overflow-hidden font-inter">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed((v) => !v)}
        apiKeyState={apiKeyState}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <header className="h-12 shrink-0 flex items-center px-4 border-b border-gray-800 bg-gray-950/80 backdrop-blur-sm gap-3">
          <div className="flex-1">
            <SearchBar isConnected={apiKeyState.isConnected} />
          </div>
        </header>

        {/* Main content */}
        <main className="flex-1 overflow-y-auto">
          {!apiKeyState.isConnected ? (
            <NoKeyState />
          ) : (
            <Routes>
              <Route path="/"              element={<Navigate to="/weekly" replace />} />
              <Route path="/weekly"        element={<WeeklyView openDrawer={openDrawer} addToast={addToast} />} />
              <Route path="/dashboard"     element={<Dashboard  openDrawer={openDrawer} />} />
              <Route path="/meetings/new"  element={<NewMeetingForm addToast={addToast} />} />
              <Route path="*"              element={<Navigate to="/weekly" replace />} />
            </Routes>
          )}
        </main>
      </div>

      <RightDrawer
        open={drawer.open}
        type={drawer.type}
        data={drawer.data}
        onClose={() => setDrawer({ open: false, type: null, data: null })}
        addToast={addToast}
      />

      <ToastContainer toasts={toasts} dismiss={dismiss} />
      <OverdueNotifier isConnected={apiKeyState.isConnected} addToast={addToast} />
    </div>
  );
}

// ── Root ─────────────────────────────────────────────────────────
export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
