import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Clock, User, ChevronRight, Loader2, Pencil } from 'lucide-react';
import StatusBadge from './StatusBadge';
import AttachmentPanel from './AttachmentPanel';
import ActionItemRow from './ActionItemRow';
import { useMeetingActionItems, useUpdateActionItem } from '../hooks/useMeetings';
import clsx from 'clsx';

const STATUS_CYCLE = ['open', 'in_progress', 'done'];

function daysUntilLabel(dateStr) {
  if (!dateStr) return '';
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const due = new Date(dateStr);
  const diff = Math.round((due - today) / 86_400_000);
  if (diff < 0)  return `${Math.abs(diff)} day${Math.abs(diff) !== 1 ? 's' : ''} overdue`;
  if (diff === 0) return 'Due today';
  return `Due in ${diff} day${diff !== 1 ? 's' : ''}`;
}

function initials(email = '') {
  return email.split('@')[0].slice(0, 2).toUpperCase();
}

/* ─── Meeting Detail Panel ────────────────────────────────────── */
function MeetingDetail({ meeting, onOpenActionItem }) {
  const { data: actionItems = [], isLoading } = useMeetingActionItems(meeting?.id);

  if (!meeting) return null;
  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-5 pb-6 space-y-5">
        {/* Header */}
        <div>
          <span className="badge bg-accent-500/15 text-accent-300 ring-1 ring-accent-500/25 text-[10px] mb-2">
            {meeting.meeting_type}
          </span>
          <h2 className="text-lg font-bold text-gray-100 leading-snug">{meeting.title}</h2>
          <p className="text-sm text-gray-500 mt-1">
            {new Date(meeting.date).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
          </p>
        </div>

        {/* Tags */}
        {meeting.tags?.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {meeting.tags.map((t) => (
              <span key={t} className="badge bg-accent-500/10 text-accent-300 ring-1 ring-accent-500/20">{t}</span>
            ))}
          </div>
        )}

        {/* Attendees */}
        {meeting.attendees?.length > 0 && (
          <Section title="Attendees">
            <div className="flex flex-wrap gap-2">
              {meeting.attendees.map((a) => (
                <div key={a} className="flex items-center gap-1.5 bg-gray-800 rounded-lg px-2.5 py-1">
                  <div className="w-5 h-5 rounded-full bg-accent-500/20 flex items-center justify-center text-[9px] font-bold text-accent-300">
                    {initials(a)}
                  </div>
                  <span className="text-xs text-gray-300">{a.split('@')[0]}</span>
                </div>
              ))}
            </div>
          </Section>
        )}

        {/* Agenda */}
        {meeting.agenda && (
          <Section title="Agenda">
            <p className="text-sm text-gray-300 whitespace-pre-wrap leading-relaxed">{meeting.agenda}</p>
          </Section>
        )}

        {/* Notes */}
        {meeting.notes && (
          <Section title="Notes">
            <p className="text-sm text-gray-300 whitespace-pre-wrap leading-relaxed">{meeting.notes}</p>
          </Section>
        )}

        {/* Action items */}
        <Section title={`Action Items${actionItems.length ? ` (${actionItems.length})` : ''}`}>
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin text-gray-500" />
          ) : actionItems.length === 0 ? (
            <p className="text-xs text-gray-500">No action items for this meeting.</p>
          ) : (
            <table className="w-full text-sm border-separate border-spacing-y-0.5">
              <tbody>
                {actionItems.map((ai) => (
                  <ActionItemRow key={ai.id} item={ai} onOpen={onOpenActionItem} compact />
                ))}
              </tbody>
            </table>
          )}
        </Section>
      </div>
    </div>
  );
}

/* ─── Action Item Detail Panel ────────────────────────────────── */
function ActionItemDetail({ item, onUpdate }) {
  const [attachments, setAttachments] = useState(item?.attachments ?? []);
  const updateMutation = useUpdateActionItem();

  useEffect(() => {
    setAttachments(item?.attachments ?? []);
  }, [item?.id]);

  if (!item) return null;

  const cycleStatus = () => {
    const idx = STATUS_CYCLE.indexOf(item.status);
    const next = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
    updateMutation.mutate({ id: item.id, status: next });
    onUpdate?.({ ...item, status: next });
  };

  const isOverdue = item.status !== 'done' && item.due_date && new Date(item.due_date) < new Date();

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto px-5 pb-6 space-y-5">
        {/* Description */}
        <div>
          <p className={clsx(
            'text-base font-semibold leading-snug',
            item.status === 'done' ? 'line-through text-gray-500' : 'text-gray-100'
          )}>
            {item.description}
          </p>
        </div>

        {/* Meta row */}
        <div className="flex flex-wrap gap-3">
          {/* Owner */}
          <div className="flex items-center gap-2 bg-gray-800 rounded-lg px-3 py-2">
            <div className="w-6 h-6 rounded-full bg-accent-500/20 flex items-center justify-center text-[10px] font-bold text-accent-300">
              {initials(item.owner)}
            </div>
            <div>
              <p className="text-[10px] text-gray-500">Owner</p>
              <p className="text-xs text-gray-200">{item.owner.split('@')[0]}</p>
            </div>
          </div>

          {/* Due */}
          <div className={clsx('flex items-center gap-2 rounded-lg px-3 py-2', isOverdue ? 'bg-red-500/10' : 'bg-gray-800')}>
            <Clock className={clsx('w-4 h-4 shrink-0', isOverdue ? 'text-red-400' : 'text-gray-400')} />
            <div>
              <p className="text-[10px] text-gray-500">Due</p>
              <p className={clsx('text-xs font-medium', isOverdue ? 'text-red-400' : 'text-gray-200')}>
                {daysUntilLabel(item.due_date)}
              </p>
            </div>
          </div>

          {/* Priority */}
          <div className="flex items-center gap-2 bg-gray-800 rounded-lg px-3 py-2">
            <div>
              <p className="text-[10px] text-gray-500">Priority</p>
              <StatusBadge status={item.priority} />
            </div>
          </div>
        </div>

        {/* Status toggle */}
        <div>
          <p className="text-xs text-gray-500 mb-2">Status</p>
          <div className="flex gap-2">
            {STATUS_CYCLE.map((s) => (
              <button
                key={s}
                onClick={() => {
                  if (s !== item.status) {
                    updateMutation.mutate({ id: item.id, status: s });
                    onUpdate?.({ ...item, status: s });
                  }
                }}
                className={clsx(
                  'flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors border',
                  item.status === s
                    ? 'bg-accent-500/15 border-accent-500/40 text-accent-300'
                    : 'border-gray-700 text-gray-500 hover:border-gray-600 hover:text-gray-300'
                )}
              >
                {s === 'in_progress' ? 'In Progress' : s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Divider */}
        <div className="border-t border-gray-800" />

        {/* Attachments */}
        <AttachmentPanel
          itemId={item.id}
          attachments={attachments}
          onUpdate={(updated) => {
            setAttachments(updated);
            onUpdate?.({ ...item, attachments: updated });
          }}
        />
      </div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div className="space-y-2">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-500">{title}</p>
      {children}
    </div>
  );
}

/* ─── Root Drawer ─────────────────────────────────────────────── */
export default function RightDrawer({ open, type, data, onClose, addToast }) {
  const [currentItem, setCurrentItem] = useState(null);
  const [view, setView]               = useState('main'); // 'main' | 'action-item'

  useEffect(() => {
    if (open) setView('main');
  }, [open, data?.id]);

  const openActionItem = (item) => {
    setCurrentItem(item);
    setView('action-item');
  };

  return (
    <>
      {/* Backdrop */}
      <AnimatePresence>
        {open && (
          <motion.div
            className="drawer-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
        )}
      </AnimatePresence>

      {/* Panel */}
      <AnimatePresence>
        {open && (
          <motion.div
            className="drawer-panel w-[420px] bg-gray-900 border-l border-gray-800 shadow-2xl flex flex-col"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-800 shrink-0">
              <div className="flex items-center gap-2">
                {view === 'action-item' && (
                  <button
                    onClick={() => setView('main')}
                    className="text-gray-500 hover:text-gray-200 transition-colors mr-1"
                  >
                    <ChevronRight className="w-4 h-4 rotate-180" />
                  </button>
                )}
                <h3 className="text-sm font-semibold text-gray-200">
                  {view === 'action-item' ? 'Action Item' : type === 'meeting' ? 'Meeting Detail' : 'Detail'}
                </h3>
              </div>
              <button onClick={onClose} className="text-gray-500 hover:text-gray-200 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-hidden">
              <AnimatePresence mode="wait">
                {view === 'main' && type === 'meeting' && (
                  <motion.div
                    key="meeting"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    className="h-full overflow-y-auto pt-4"
                  >
                    <MeetingDetail meeting={data} onOpenActionItem={openActionItem} />
                  </motion.div>
                )}
                {view === 'action-item' && (
                  <motion.div
                    key="action-item"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="h-full overflow-y-auto pt-4"
                  >
                    <ActionItemDetail
                      item={currentItem}
                      onUpdate={(updated) => setCurrentItem(updated)}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
