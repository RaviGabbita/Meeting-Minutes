import { motion } from 'framer-motion';
import { Calendar, Users } from 'lucide-react';
import { StatusDotCluster } from './StatusBadge';
import clsx from 'clsx';

function initials(email) {
  const name = email.split('@')[0];
  return name.slice(0, 2).toUpperCase();
}

const TYPE_COLORS = {
  Planning:   'bg-violet-500/15 text-violet-300 border-violet-500/25',
  Technical:  'bg-cyan-500/15   text-cyan-300   border-cyan-500/25',
  Sync:       'bg-emerald-500/15 text-emerald-300 border-emerald-500/25',
  'All-Hands':'bg-amber-500/15  text-amber-300  border-amber-500/25',
};

export default function MeetingCard({ meeting, actionItems = [], onClick, highlighted }) {
  const typeColor = TYPE_COLORS[meeting.meeting_type] ?? 'bg-gray-700/40 text-gray-300 border-gray-600/40';

  return (
    <motion.button
      layout
      whileHover={{ y: -2, boxShadow: '0 8px 32px rgba(99,102,241,0.15)' }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      className={clsx(
        'glass text-left w-56 shrink-0 p-3.5 flex flex-col gap-2.5 cursor-pointer transition-shadow',
        highlighted && 'ring-2 ring-accent-500'
      )}
    >
      {/* Type pill + status dots */}
      <div className="flex items-center justify-between">
        <span className={clsx('badge border text-[10px]', typeColor)}>
          {meeting.meeting_type}
        </span>
        <StatusDotCluster items={actionItems} />
      </div>

      {/* Title */}
      <p className="text-sm font-semibold text-gray-100 line-clamp-2 leading-snug">
        {meeting.title}
      </p>

      {/* Date */}
      <div className="flex items-center gap-1.5 text-xs text-gray-500">
        <Calendar className="w-3 h-3 shrink-0" />
        {new Date(meeting.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
      </div>

      {/* Tags */}
      {meeting.tags?.length > 0 && (
        <div className="flex gap-1 flex-wrap">
          {meeting.tags.slice(0, 3).map((t) => (
            <span key={t} className="text-[10px] px-1.5 py-0.5 rounded-full bg-accent-500/10 text-accent-400">
              {t}
            </span>
          ))}
        </div>
      )}

      {/* Attendee avatar stack */}
      {meeting.attendees?.length > 0 && (
        <div className="flex items-center">
          <div className="flex -space-x-2">
            {meeting.attendees.slice(0, 4).map((a) => (
              <div
                key={a}
                title={a}
                className="w-6 h-6 rounded-full bg-gray-700 border-2 border-gray-900
                           flex items-center justify-center text-[9px] font-bold text-gray-300"
              >
                {initials(a)}
              </div>
            ))}
          </div>
          {meeting.attendees.length > 4 && (
            <span className="ml-1.5 text-[10px] text-gray-500">+{meeting.attendees.length - 4}</span>
          )}
        </div>
      )}

      {/* Action item count */}
      {actionItems.length > 0 && (
        <div className="flex items-center gap-1 text-[11px] text-gray-500">
          <Users className="w-3 h-3" />
          {actionItems.length} action item{actionItems.length !== 1 ? 's' : ''}
        </div>
      )}
    </motion.button>
  );
}
