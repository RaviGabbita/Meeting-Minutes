import clsx from 'clsx';

const CONFIG = {
  open:        { label: 'Open',        color: 'bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30' },
  in_progress: { label: 'In Progress', color: 'bg-amber-500/15  text-amber-400  ring-1 ring-amber-500/30' },
  done:        { label: 'Done',        color: 'bg-gray-700/60   text-gray-400  ring-1 ring-gray-600/40' },
  overdue:     { label: 'Overdue',     color: 'bg-red-500/15    text-red-400   ring-1 ring-red-500/30' },
  low:         { label: 'Low',         color: 'bg-sky-500/15    text-sky-400   ring-1 ring-sky-500/30' },
  medium:      { label: 'Medium',      color: 'bg-amber-500/15  text-amber-400 ring-1 ring-amber-500/30' },
  high:        { label: 'High',        color: 'bg-red-500/15    text-red-400   ring-1 ring-red-500/30' },
};

export default function StatusBadge({ status, className }) {
  const cfg = CONFIG[status] ?? { label: status, color: 'bg-gray-700/60 text-gray-400' };
  return (
    <span className={clsx('badge', cfg.color, className)}>
      {cfg.label}
    </span>
  );
}

/** Returns a Tailwind left-border class for a row based on status and due_date. */
export function rowClass(item) {
  if (!item) return '';
  if (item.status === 'done') return 'row-done';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (item.due_date) {
    const due = new Date(item.due_date);
    const diff = (due - today) / 86_400_000;
    if (diff < 0) return 'row-overdue';
    if (diff <= 3 || item.status === 'in_progress') return 'row-warning';
  }
  return 'row-on-track';
}

/** Three-dot cluster representing status distribution of an array of action items. */
export function StatusDotCluster({ items = [] }) {
  const overdue = items.some((i) => {
    if (i.status === 'done') return false;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    return i.due_date && new Date(i.due_date) < today;
  });
  const inProg  = items.some((i) => i.status === 'in_progress');
  const done    = items.every((i) => i.status === 'done');

  return (
    <span className="flex items-center gap-1">
      <span className={clsx('w-2 h-2 rounded-full', overdue ? 'bg-red-500' : 'bg-gray-700')} title="Overdue" />
      <span className={clsx('w-2 h-2 rounded-full', inProg  ? 'bg-amber-400' : 'bg-gray-700')} title="In Progress" />
      <span className={clsx('w-2 h-2 rounded-full', done    ? 'bg-emerald-500' : 'bg-gray-700')} title="Done" />
    </span>
  );
}
