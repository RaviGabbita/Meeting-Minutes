import { useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronRight, Paperclip } from 'lucide-react';
import StatusBadge, { rowClass } from './StatusBadge';
import clsx from 'clsx';

function daysUntil(dateStr) {
  if (!dateStr) return null;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const due   = new Date(dateStr);
  return Math.round((due - today) / 86_400_000);
}

function DueChip({ dateStr }) {
  const days = daysUntil(dateStr);
  if (days === null) return null;
  if (days < 0)  return <span className="badge bg-red-500/15 text-red-400 ring-1 ring-red-500/30">{Math.abs(days)}d overdue</span>;
  if (days === 0) return <span className="badge bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30">Today</span>;
  if (days <= 3)  return <span className="badge bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30">In {days}d</span>;
  return (
    <span className="badge bg-gray-700/40 text-gray-400 ring-1 ring-gray-600/30">
      {new Date(dateStr).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
    </span>
  );
}

function initials(email = '') {
  return email.split('@')[0].slice(0, 2).toUpperCase();
}

export default function ActionItemRow({ item, onOpen, compact = false }) {
  const isOverdue = (() => {
    if (item.status === 'done' || !item.due_date) return false;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    return new Date(item.due_date) < today;
  })();

  const effectiveStatus = isOverdue && item.status !== 'done' ? 'overdue' : item.status;

  return (
    <motion.tr
      layout
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className={clsx(
        'group cursor-pointer hover:bg-gray-800/40 transition-colors',
        rowClass(item)
      )}
      onClick={() => onOpen?.(item)}
    >
      {/* Status */}
      <td className="px-3 py-2.5 whitespace-nowrap">
        <StatusBadge status={effectiveStatus} />
      </td>

      {/* Description */}
      <td className="px-3 py-2.5 max-w-xs">
        <p className={clsx(
          'text-sm truncate',
          item.status === 'done' ? 'line-through text-gray-500' : 'text-gray-200'
        )}>
          {item.description}
        </p>
      </td>

      {!compact && (
        <>
          {/* Owner */}
          <td className="px-3 py-2.5 whitespace-nowrap">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 rounded-full bg-gray-700 flex items-center justify-center text-[9px] font-bold text-gray-300">
                {initials(item.owner)}
              </div>
              <span className="text-xs text-gray-400 truncate max-w-[120px]" title={item.owner}>
                {item.owner.split('@')[0]}
              </span>
            </div>
          </td>

          {/* Due */}
          <td className="px-3 py-2.5 whitespace-nowrap">
            <DueChip dateStr={item.due_date} />
          </td>

          {/* Priority */}
          <td className="px-3 py-2.5 whitespace-nowrap">
            <StatusBadge status={item.priority} />
          </td>
        </>
      )}

      {/* Attachments indicator */}
      <td className="px-3 py-2.5 whitespace-nowrap">
        {item.attachments?.length > 0 && (
          <span className="flex items-center gap-1 text-[11px] text-gray-500">
            <Paperclip className="w-3 h-3" /> {item.attachments.length}
          </span>
        )}
      </td>

      {/* Open drawer */}
      <td className="px-2 py-2.5 text-right">
        <ChevronRight className="w-4 h-4 text-gray-600 group-hover:text-accent-400 transition-colors" />
      </td>
    </motion.tr>
  );
}
