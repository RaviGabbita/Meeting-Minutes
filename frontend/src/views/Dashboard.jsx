import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  ClipboardList, Loader2, TrendingUp, Clock, CheckCircle2, Calendar,
  ChevronDown, ChevronUp, ChevronsUpDown, RefreshCw,
} from 'lucide-react';
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTip,
  LineChart, Line, XAxis, YAxis, CartesianGrid, Legend,
} from 'recharts';
import { useDashboard, useUpdateActionItem } from '../hooks/useMeetings';
import ActionItemRow from '../components/ActionItemRow';
import StatusBadge from '../components/StatusBadge';
import clsx from 'clsx';

/* ─── Count-up animation ─────────────────────────────────────── */
function CountUp({ target, duration = 800 }) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (target === 0) { setVal(0); return; }
    const start = Date.now();
    const tick = () => {
      const elapsed = Date.now() - start;
      const pct = Math.min(elapsed / duration, 1);
      setVal(Math.round(pct * target));
      if (pct < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, [target, duration]);
  return <span>{val}</span>;
}

/* ─── KPI card ───────────────────────────────────────────────── */
function KpiCard({ icon: Icon, label, value, color, pulse }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className={clsx(
        'glass p-4 flex gap-3 items-center',
        pulse && 'animate-pulse-glow'
      )}
    >
      <div className={clsx('w-10 h-10 rounded-xl flex items-center justify-center shrink-0', color)}>
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <p className="text-xs text-gray-500">{label}</p>
        <p className="text-2xl font-bold text-gray-100">
          <CountUp target={value} />
        </p>
      </div>
    </motion.div>
  );
}

/* ─── Status filter tabs ─────────────────────────────────────── */
const TABS = ['All', 'Open', 'In Progress', 'Overdue', 'Done'];
const TAB_STATUSES = {
  All:         null,
  Open:        'open',
  'In Progress':'in_progress',
  Overdue:     '__overdue__',
  Done:        'done',
};

const DONUT_COLORS = {
  open:        '#10b981',
  in_progress: '#f59e0b',
  done:        '#6b7280',
};

export default function Dashboard({ openDrawer }) {
  const { data, isLoading, error, refetch } = useDashboard();
  const [activeTab, setActiveTab]   = useState('All');
  const [ownerFilter, setOwnerFilter] = useState('');
  const [sortCol, setSortCol]       = useState('due_date');
  const [sortDir, setSortDir]       = useState('asc');
  const updateItem = useUpdateActionItem();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full gap-2 text-gray-500">
        <Loader2 className="w-5 h-5 animate-spin" /> Loading dashboard…
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 text-center">
        <p className="text-sm text-red-400">Failed to load dashboard.</p>
        <button onClick={refetch} className="btn-ghost text-sm flex items-center gap-1.5">
          <RefreshCw className="w-3.5 h-3.5" /> Retry
        </button>
      </div>
    );
  }

  const kpi = data?.kpi ?? {};
  const allItems = data?.action_items ?? [];
  const sparkline = data?.sparkline ?? [];
  const statusDist = data?.status_distribution ?? {};
  const today = new Date(); today.setHours(0, 0, 0, 0);

  // Derive owners list for filter
  const owners = [...new Set(allItems.map((i) => i.owner?.split('@')[0]).filter(Boolean))].sort();

  // Filter
  let filtered = allItems.filter((i) => {
    if (ownerFilter && !i.owner?.includes(ownerFilter)) return false;
    const tabStatus = TAB_STATUSES[activeTab];
    if (!tabStatus) return true;
    if (tabStatus === '__overdue__') {
      return i.status !== 'done' && i.due_date && new Date(i.due_date) < today;
    }
    return i.status === tabStatus;
  });

  // Sort
  filtered = [...filtered].sort((a, b) => {
    let va = a[sortCol] ?? '';
    let vb = b[sortCol] ?? '';
    // Overdue always first when not sorted by something else
    const aOverdue = a.status !== 'done' && a.due_date && new Date(a.due_date) < today;
    const bOverdue = b.status !== 'done' && b.due_date && new Date(b.due_date) < today;
    if (aOverdue && !bOverdue) return -1;
    if (!aOverdue && bOverdue) return 1;
    if (va < vb) return sortDir === 'asc' ? -1 : 1;
    if (va > vb) return sortDir === 'asc' ? 1 : -1;
    return 0;
  });

  const toggleSort = (col) => {
    if (sortCol === col) setSortDir((d) => d === 'asc' ? 'desc' : 'asc');
    else { setSortCol(col); setSortDir('asc'); }
  };

  const SortIcon = ({ col }) => {
    if (sortCol !== col) return <ChevronsUpDown className="w-3 h-3 text-gray-600" />;
    return sortDir === 'asc'
      ? <ChevronUp className="w-3 h-3 text-accent-400" />
      : <ChevronDown className="w-3 h-3 text-accent-400" />;
  };

  // Donut chart data
  const donutData = Object.entries(statusDist).map(([name, value]) => ({ name, value }));

  return (
    <div className="px-6 py-5 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-100">Dashboard</h1>
        <button onClick={refetch} className="btn-ghost text-xs flex items-center gap-1.5">
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard icon={ClipboardList}  label="Open"              value={kpi.total_open ?? 0}         color="bg-emerald-500/15 text-emerald-400" />
        <KpiCard icon={TrendingUp}     label="In Progress"       value={kpi.in_progress ?? 0}         color="bg-amber-500/15 text-amber-400" />
        <KpiCard icon={Clock}          label="Overdue"           value={kpi.overdue ?? 0}              color="bg-red-500/15 text-red-400" pulse={kpi.overdue > 0} />
        <KpiCard icon={Calendar}       label="Meetings This Week" value={kpi.meetings_this_week ?? 0}  color="bg-accent-500/15 text-accent-400" />
      </div>

      {/* Table + charts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Action items table (2/3 width) */}
        <div className="xl:col-span-2 glass overflow-hidden">
          {/* Tabs + filter */}
          <div className="px-4 pt-3 pb-2 border-b border-gray-800 flex flex-wrap items-center gap-2">
            <div className="flex gap-1 flex-wrap">
              {TABS.map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={clsx(
                    'px-2.5 py-1 rounded-md text-xs font-medium transition-colors',
                    activeTab === tab
                      ? 'bg-accent-500/15 text-accent-300'
                      : 'text-gray-500 hover:text-gray-300'
                  )}
                >
                  {tab}
                </button>
              ))}
            </div>
            <div className="ml-auto">
              <select
                value={ownerFilter}
                onChange={(e) => setOwnerFilter(e.target.value)}
                className="field text-xs py-1 w-36"
              >
                <option value="">All owners</option>
                {owners.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[10px] uppercase tracking-widest text-gray-500 border-b border-gray-800">
                  <th className="px-3 py-2 text-left">Status</th>
                  <th
                    className="px-3 py-2 text-left cursor-pointer hover:text-gray-300 transition-colors"
                    onClick={() => toggleSort('description')}
                  >
                    <span className="flex items-center gap-1">Description <SortIcon col="description" /></span>
                  </th>
                  <th
                    className="px-3 py-2 text-left cursor-pointer hover:text-gray-300 transition-colors"
                    onClick={() => toggleSort('owner')}
                  >
                    <span className="flex items-center gap-1">Owner <SortIcon col="owner" /></span>
                  </th>
                  <th
                    className="px-3 py-2 text-left cursor-pointer hover:text-gray-300 transition-colors"
                    onClick={() => toggleSort('due_date')}
                  >
                    <span className="flex items-center gap-1">Due <SortIcon col="due_date" /></span>
                  </th>
                  <th
                    className="px-3 py-2 text-left cursor-pointer hover:text-gray-300 transition-colors"
                    onClick={() => toggleSort('priority')}
                  >
                    <span className="flex items-center gap-1">Priority <SortIcon col="priority" /></span>
                  </th>
                  <th className="px-3 py-2" />
                  <th className="px-2 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800/50">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-sm text-gray-500">
                      No items match the current filter.
                    </td>
                  </tr>
                ) : (
                  filtered.map((item) => (
                    <ActionItemRow
                      key={item.id}
                      item={item}
                      onOpen={(it) => openDrawer({ open: true, type: 'action-item-from-dashboard', data: it })}
                    />
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Charts (1/3 width) */}
        <div className="space-y-4">
          {/* Donut */}
          <div className="glass p-4">
            <p className="text-xs font-semibold text-gray-400 mb-3">Status Distribution</p>
            {donutData.length > 0 ? (
              <ResponsiveContainer width="100%" height={160}>
                <PieChart>
                  <Pie data={donutData} dataKey="value" innerRadius={45} outerRadius={68} paddingAngle={3}>
                    {donutData.map((entry) => (
                      <Cell key={entry.name} fill={DONUT_COLORS[entry.name] ?? '#6366f1'} />
                    ))}
                  </Pie>
                  <RechartsTip
                    contentStyle={{ background: '#1f2937', border: '1px solid #374151', borderRadius: 8, fontSize: 11 }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-xs text-gray-600 text-center py-8">No data</p>
            )}
            <div className="flex flex-wrap gap-2 justify-center mt-1">
              {donutData.map((d) => (
                <div key={d.name} className="flex items-center gap-1.5 text-[10px] text-gray-400">
                  <span className="w-2 h-2 rounded-full" style={{ background: DONUT_COLORS[d.name] ?? '#6366f1' }} />
                  {d.name} ({d.value})
                </div>
              ))}
            </div>
          </div>

          {/* Sparkline */}
          <div className="glass p-4">
            <p className="text-xs font-semibold text-gray-400 mb-3">Opened vs Closed (8 wks)</p>
            {sparkline.length > 0 ? (
              <ResponsiveContainer width="100%" height={120}>
                <LineChart data={sparkline} margin={{ top: 0, right: 4, left: -24, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                  <XAxis dataKey="week" tick={{ fontSize: 9, fill: '#6b7280' }} />
                  <YAxis tick={{ fontSize: 9, fill: '#6b7280' }} allowDecimals={false} />
                  <RechartsTip
                    contentStyle={{ background: '#1f2937', border: '1px solid #374151', borderRadius: 8, fontSize: 11 }}
                  />
                  <Line type="monotone" dataKey="opened" stroke="#6366f1" strokeWidth={2} dot={false} name="Opened" />
                  <Line type="monotone" dataKey="closed" stroke="#10b981" strokeWidth={2} dot={false} name="Closed" />
                  <Legend iconSize={8} wrapperStyle={{ fontSize: 10 }} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-xs text-gray-600 text-center py-6">No data</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
