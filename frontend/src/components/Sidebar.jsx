import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  KeyRound, CheckCircle2, AlertCircle, ChevronLeft, ChevronRight,
  LayoutDashboard, CalendarDays, PlusCircle, ExternalLink,
  User, Bell, LogOut, Loader2, Eye, EyeOff,
} from 'lucide-react';
import clsx from 'clsx';
import { useUpdateUser } from '../hooks/useMeetings';

const NAV_ITEMS = [
  { to: '/weekly',        icon: CalendarDays,    label: 'Weekly View'  },
  { to: '/dashboard',     icon: LayoutDashboard, label: 'Dashboard'    },
  { to: '/meetings/new',  icon: PlusCircle,      label: 'New Meeting'  },
];

export default function Sidebar({ collapsed, onToggle, apiKeyState }) {
  const { isConnected, maskedKey, error, isLoading, connect, disconnect } = apiKeyState;
  const [inputKey, setInputKey]   = useState('');
  const [showKey, setShowKey]     = useState(false);
  const [editUser, setEditUser]   = useState(false);
  const [userName, setUserName]   = useState('Alice Johnson');
  const [userEmail, setUserEmail] = useState('alice@company.com');
  const [daysBefore, setDaysBefore] = useState(3);
  const [emailNotif, setEmailNotif] = useState(false);
  const updateUser = useUpdateUser();

  const handleConnect = (e) => {
    e.preventDefault();
    if (inputKey.trim()) connect(inputKey.trim());
  };

  const saveProfile = () => {
    setEditUser(false);
    // In a real app, you'd look up the user id from the users list
    updateUser.mutate({ id: 'profile', name: userName, email: userEmail,
      notification_prefs: { days_before: daysBefore, channels: { in_app: true, email: emailNotif } } });
  };

  return (
    <motion.aside
      animate={{ width: collapsed ? 56 : 240 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      className="relative flex flex-col h-full bg-gray-900 border-r border-gray-800 overflow-hidden shrink-0 z-10"
    >
      {/* Toggle button */}
      <button
        onClick={onToggle}
        className="absolute -right-3 top-6 z-20 w-6 h-6 rounded-full bg-gray-800 border border-gray-700
                   flex items-center justify-center text-gray-400 hover:text-gray-100 hover:bg-gray-700
                   transition-colors shadow-lg"
      >
        {collapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronLeft className="w-3 h-3" />}
      </button>

      <div className="flex flex-col h-full overflow-y-auto overflow-x-hidden">
        {/* Logo */}
        <div className="flex items-center gap-2 px-3 pt-5 pb-4 border-b border-gray-800 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-accent-500 flex items-center justify-center shrink-0 shadow-lg shadow-accent-500/20">
            <CalendarDays className="w-4 h-4 text-white" />
          </div>
          <AnimatePresence>
            {!collapsed && (
              <motion.span
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="font-semibold text-sm text-gray-100 whitespace-nowrap"
              >
                Meeting Minutes
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        {/* API Key section */}
        <AnimatePresence>
          {!collapsed && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="px-3 py-4 border-b border-gray-800 shrink-0"
            >
              <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-500 mb-2">
                OpenAI API Key
              </p>

              {isConnected ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="text-xs text-emerald-300 font-mono truncate">{maskedKey}</span>
                  </div>
                  <button
                    onClick={disconnect}
                    className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-red-400 transition-colors"
                  >
                    <LogOut className="w-3 h-3" /> Disconnect
                  </button>
                </div>
              ) : (
                <form onSubmit={handleConnect} className="space-y-2">
                  <div className="relative">
                    <input
                      value={inputKey}
                      onChange={(e) => setInputKey(e.target.value)}
                      type={showKey ? 'text' : 'password'}
                      placeholder="sk-…"
                      className="field text-xs pr-8"
                      autoComplete="off"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300"
                    >
                      {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={isLoading || !inputKey.trim()}
                    className="btn-accent w-full text-xs py-1.5 flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : null}
                    {isLoading ? 'Connecting…' : 'Connect'}
                  </button>

                  {error && (
                    <p className="flex items-start gap-1 text-[11px] text-red-400">
                      <AlertCircle className="w-3 h-3 mt-0.5 shrink-0" /> {error}
                    </p>
                  )}

                  <a
                    href="https://platform.openai.com/api-keys"
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-[11px] text-gray-500 hover:text-accent-400 transition-colors"
                  >
                    Get your API key <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </form>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Collapsed key icon */}
        {collapsed && !isConnected && (
          <div className="flex justify-center py-3 border-b border-gray-800">
            <button onClick={onToggle} className="text-gray-500 hover:text-accent-400 transition-colors" title="Enter API key">
              <KeyRound className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 px-2 py-3 space-y-0.5">
          {NAV_ITEMS.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-2.5 px-2 py-2 rounded-lg text-sm transition-colors group',
                  isActive
                    ? 'bg-accent-500/15 text-accent-300'
                    : 'text-gray-400 hover:text-gray-100 hover:bg-gray-800'
                )
              }
              title={collapsed ? label : undefined}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <AnimatePresence>
                {!collapsed && (
                  <motion.span
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="whitespace-nowrap"
                  >
                    {label}
                  </motion.span>
                )}
              </AnimatePresence>
            </NavLink>
          ))}
        </nav>

        {/* User profile + notification prefs */}
        <AnimatePresence>
          {!collapsed && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="px-3 pb-4 border-t border-gray-800 pt-3 shrink-0 space-y-3"
            >
              {/* User profile */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-accent-500/20 flex items-center justify-center">
                      <User className="w-3.5 h-3.5 text-accent-400" />
                    </div>
                    <span className="text-xs text-gray-400">Profile</span>
                  </div>
                  <button
                    onClick={() => setEditUser((v) => !v)}
                    className="text-[11px] text-gray-500 hover:text-accent-400 transition-colors"
                  >
                    {editUser ? 'Cancel' : 'Edit'}
                  </button>
                </div>
                {editUser ? (
                  <div className="space-y-1.5">
                    <input value={userName} onChange={(e) => setUserName(e.target.value)}
                      className="field text-xs py-1" placeholder="Name" />
                    <input value={userEmail} onChange={(e) => setUserEmail(e.target.value)}
                      className="field text-xs py-1" placeholder="Email" />
                    <button onClick={saveProfile} className="btn-accent w-full text-xs py-1">Save</button>
                  </div>
                ) : (
                  <div className="text-xs text-gray-300 space-y-0.5">
                    <p className="font-medium">{userName}</p>
                    <p className="text-gray-500 truncate">{userEmail}</p>
                  </div>
                )}
              </div>

              {/* Notification prefs */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-gray-500" />
                  <span className="text-[10px] font-semibold uppercase tracking-widest text-gray-500">
                    Notifications
                  </span>
                </div>
                <div className="text-xs text-gray-400 space-y-1.5">
                  <label className="flex items-center justify-between">
                    <span>Days before due</span>
                    <span className="font-mono text-accent-400">{daysBefore}d</span>
                  </label>
                  <input
                    type="range" min="1" max="14" value={daysBefore}
                    onChange={(e) => setDaysBefore(Number(e.target.value))}
                    className="w-full accent-accent-500"
                  />
                  <label className="flex items-center justify-between cursor-pointer">
                    <span>Email notifications</span>
                    <button
                      onClick={() => setEmailNotif((v) => !v)}
                      className={clsx(
                        'w-8 h-4 rounded-full transition-colors relative',
                        emailNotif ? 'bg-accent-500' : 'bg-gray-700'
                      )}
                    >
                      <span className={clsx(
                        'absolute top-0.5 w-3 h-3 rounded-full bg-white transition-transform shadow',
                        emailNotif ? 'translate-x-4' : 'translate-x-0.5'
                      )} />
                    </button>
                  </label>
                  <label className="flex items-center justify-between">
                    <span>In-app</span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  </label>
                </div>
              </div>

              {/* App version */}
              <p className="text-[10px] text-gray-600 font-mono">v1.0.0</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.aside>
  );
}
