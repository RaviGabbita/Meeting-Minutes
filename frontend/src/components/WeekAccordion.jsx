import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, Calendar } from 'lucide-react';
import MeetingCard from './MeetingCard';
import clsx from 'clsx';

function getISOWeekLabel(year, weekNum) {
  // Find Monday of that ISO week
  const jan4 = new Date(year, 0, 4);
  const dayOfWeek = jan4.getDay() || 7;
  const weekStart = new Date(jan4);
  weekStart.setDate(jan4.getDate() - dayOfWeek + 1 + (weekNum - 1) * 7);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekStart.getDate() + 6);

  const fmt = (d) =>
    d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return `${fmt(weekStart)} – ${fmt(weekEnd)}`;
}

function WeekMiniBar({ items }) {
  const total = items.length;
  if (total === 0) return null;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const overdue   = items.filter((i) => i.status !== 'done' && i.due_date && new Date(i.due_date) < today).length;
  const inProg    = items.filter((i) => i.status === 'in_progress').length;
  const done      = items.filter((i) => i.status === 'done').length;

  return (
    <div className="flex h-1.5 rounded-full overflow-hidden w-20 gap-px" title={`${overdue} overdue, ${inProg} in-progress, ${done} done`}>
      <div className="bg-red-500"    style={{ flex: overdue  }} />
      <div className="bg-amber-400"  style={{ flex: inProg   }} />
      <div className="bg-emerald-500" style={{ flex: done    }} />
      <div className="bg-gray-700"   style={{ flex: Math.max(0, total - overdue - inProg - done) }} />
    </div>
  );
}

function MeetingTypeSection({ type, meetings, allActionItems, onMeetingClick, highlightId }) {
  return (
    <div className="mb-4">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-500 mb-2 px-1">{type}</p>
      <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-thin">
        {meetings.map((m) => {
          const items = allActionItems.filter((ai) => ai.meeting_id === m.id);
          return (
            <MeetingCard
              key={m.id}
              meeting={m}
              actionItems={items}
              highlighted={m.id === highlightId}
              onClick={() => onMeetingClick(m)}
            />
          );
        })}
      </div>
    </div>
  );
}

export default function WeekAccordion({ meetings = [], allActionItems = [], onMeetingClick, highlightId }) {
  // Group meetings by (year, week_number)
  const weeks = {};
  for (const m of meetings) {
    const key = `${m.year}-${String(m.week_number).padStart(2, '0')}`;
    if (!weeks[key]) weeks[key] = { year: m.year, week_number: m.week_number, meetings: [] };
    weeks[key].meetings.push(m);
  }
  const sortedWeeks = Object.values(weeks).sort(
    (a, b) => b.year * 100 + b.week_number - (a.year * 100 + a.week_number)
  );

  const [openWeeks, setOpenWeeks] = useState(() => {
    // Default: open the most recent week
    if (sortedWeeks.length > 0) {
      const first = sortedWeeks[0];
      return new Set([`${first.year}-${first.week_number}`]);
    }
    return new Set();
  });

  // Auto-open week that contains the highlighted meeting
  useEffect(() => {
    if (!highlightId) return;
    const meeting = meetings.find((m) => m.id === highlightId);
    if (meeting) {
      setOpenWeeks((prev) => new Set([...prev, `${meeting.year}-${meeting.week_number}`]));
    }
  }, [highlightId, meetings]);

  const toggle = (key) => {
    setOpenWeeks((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  };

  if (sortedWeeks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center text-gray-500">
        <Calendar className="w-12 h-12 mb-4 opacity-30" />
        <p className="text-base font-medium text-gray-400">No meetings yet</p>
        <p className="text-sm mt-1">Create your first meeting using "New Meeting".</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {sortedWeeks.map(({ year, week_number, meetings: wMeetings }) => {
        const key = `${year}-${week_number}`;
        const isOpen = openWeeks.has(key);
        const weekItems = allActionItems.filter((ai) =>
          wMeetings.some((m) => m.id === ai.meeting_id)
        );

        // Group by type
        const byType = {};
        for (const m of wMeetings) {
          if (!byType[m.meeting_type]) byType[m.meeting_type] = [];
          byType[m.meeting_type].push(m);
        }

        return (
          <div key={key} className="glass overflow-hidden">
            {/* Week header row */}
            <button
              onClick={() => toggle(key)}
              className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-800/30 transition-colors"
            >
              <div className="flex items-center gap-3">
                <ChevronDown
                  className={clsx(
                    'w-4 h-4 text-gray-500 transition-transform',
                    isOpen ? 'rotate-0' : '-rotate-90'
                  )}
                />
                <div className="text-left">
                  <p className="text-sm font-semibold text-gray-200">
                    Week {week_number} · {year}
                  </p>
                  <p className="text-xs text-gray-500">{getISOWeekLabel(year, week_number)}</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <WeekMiniBar items={weekItems} />
                <span className="text-xs text-gray-500">
                  {wMeetings.length} meeting{wMeetings.length !== 1 ? 's' : ''}
                </span>
              </div>
            </button>

            {/* Expanded content */}
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  key="content"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.22, ease: 'easeInOut' }}
                  className="overflow-hidden"
                >
                  <div className="px-4 pt-2 pb-4 border-t border-gray-800/50">
                    {Object.entries(byType).map(([type, typeMeetings]) => (
                      <MeetingTypeSection
                        key={type}
                        type={type}
                        meetings={typeMeetings}
                        allActionItems={allActionItems}
                        onMeetingClick={onMeetingClick}
                        highlightId={highlightId}
                      />
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
