import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Trash2, Loader2, ChevronDown, ChevronUp, Tag, Users } from 'lucide-react';
import { useCreateMeeting } from '../hooks/useMeetings';
import StatusBadge from '../components/StatusBadge';
import clsx from 'clsx';

const MEETING_TYPES = ['Planning', 'Technical', 'Sync', 'All-Hands', 'Review', 'Retrospective', 'Other'];
const PRIORITIES    = ['low', 'medium', 'high'];

function today() {
  return new Date().toISOString().slice(0, 10);
}

function SectionCard({ title, defaultOpen = true, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="glass overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-5 py-3.5 hover:bg-gray-800/20 transition-colors"
      >
        <span className="text-sm font-semibold text-gray-200">{title}</span>
        {open ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-5 pb-5 pt-1 space-y-4 border-t border-gray-800/50">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function TagInput({ label, values, onChange, placeholder }) {
  const [input, setInput] = useState('');
  const add = () => {
    const v = input.trim();
    if (v && !values.includes(v)) onChange([...values, v]);
    setInput('');
  };
  const remove = (i) => onChange(values.filter((_, idx) => idx !== i));
  return (
    <div>
      <label className="block text-xs text-gray-400 mb-1">{label}</label>
      <div className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
          placeholder={placeholder}
          className="field text-sm flex-1"
        />
        <button type="button" onClick={add} className="btn-ghost text-xs px-3">
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>
      {values.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {values.map((v, i) => (
            <span key={i} className="badge bg-accent-500/10 text-accent-300 ring-1 ring-accent-500/20 gap-1">
              {v}
              <button type="button" onClick={() => remove(i)} className="hover:text-red-400 transition-colors ml-0.5">×</button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function ActionItemBuilder({ items, onChange, attendees }) {
  const add = () => {
    onChange([...items, { description: '', owner: '', due_date: today(), priority: 'medium', status: 'open' }]);
  };
  const remove = (idx) => onChange(items.filter((_, i) => i !== idx));
  const update = (idx, field, val) => {
    const next = items.map((it, i) => i === idx ? { ...it, [field]: val } : it);
    onChange(next);
  };

  return (
    <div className="space-y-3">
      <AnimatePresence>
        {items.map((item, idx) => (
          <motion.div
            key={idx}
            layout
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, height: 0 }}
            className="glass p-3 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-gray-500">Item #{idx + 1}</span>
              <button type="button" onClick={() => remove(idx)} className="text-gray-600 hover:text-red-400 transition-colors">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <input
              value={item.description}
              onChange={(e) => update(idx, 'description', e.target.value)}
              placeholder="Describe the action item…"
              className="field text-sm"
            />

            <div className="grid grid-cols-2 gap-2">
              {/* Owner */}
              <div>
                <label className="block text-[10px] text-gray-500 mb-1">Owner</label>
                {attendees.length > 0 ? (
                  <select
                    value={item.owner}
                    onChange={(e) => update(idx, 'owner', e.target.value)}
                    className="field text-sm"
                  >
                    <option value="">Select owner</option>
                    {attendees.map((a) => <option key={a} value={a}>{a}</option>)}
                  </select>
                ) : (
                  <input
                    value={item.owner}
                    onChange={(e) => update(idx, 'owner', e.target.value)}
                    placeholder="owner@company.com"
                    className="field text-sm"
                  />
                )}
              </div>

              {/* Due date */}
              <div>
                <label className="block text-[10px] text-gray-500 mb-1">Due Date</label>
                <input
                  type="date"
                  value={item.due_date}
                  onChange={(e) => update(idx, 'due_date', e.target.value)}
                  className="field text-sm"
                />
              </div>
            </div>

            {/* Priority selector */}
            <div>
              <label className="block text-[10px] text-gray-500 mb-1">Priority</label>
              <div className="flex gap-1.5">
                {PRIORITIES.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => update(idx, 'priority', p)}
                    className={clsx(
                      'flex-1 py-1 rounded-md text-xs font-medium transition-colors border',
                      item.priority === p
                        ? 'bg-accent-500/15 border-accent-500/40 text-accent-300'
                        : 'border-gray-700 text-gray-500 hover:text-gray-300'
                    )}
                  >
                    {p.charAt(0).toUpperCase() + p.slice(1)}
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>

      <button
        type="button"
        onClick={add}
        className="w-full py-2 border border-dashed border-gray-700 rounded-lg text-xs text-gray-500
                   hover:border-accent-500/50 hover:text-accent-400 transition-colors flex items-center justify-center gap-1.5"
      >
        <Plus className="w-3.5 h-3.5" /> Add action item
      </button>
    </div>
  );
}

export default function NewMeetingForm({ addToast }) {
  const navigate  = useNavigate();
  const create    = useCreateMeeting();

  const [title, setTitle]             = useState('');
  const [date, setDate]               = useState(today());
  const [meetingType, setMeetingType] = useState('');
  const [tags, setTags]               = useState([]);
  const [attendees, setAttendees]     = useState([]);
  const [agenda, setAgenda]           = useState('');
  const [notes, setNotes]             = useState('');
  const [actionItems, setActionItems] = useState([]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !date || !meetingType) {
      addToast({ type: 'error', title: 'Missing fields', message: 'Title, date, and meeting type are required.' });
      return;
    }
    try {
      await create.mutateAsync({ title, date, meeting_type: meetingType, tags, attendees, agenda, notes, action_items: actionItems });
      addToast({ type: 'success', title: 'Meeting created', message: 'Embeddings generated and stored.' });
      navigate('/weekly');
    } catch (err) {
      const msg = err?.response?.data?.detail || 'Failed to create meeting.';
      addToast({ type: 'error', title: 'Error', message: msg });
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-6 py-5">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-100">New Meeting</h1>
        <p className="text-sm text-gray-500 mt-1">Embeddings are generated server-side using your API key.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Meeting info */}
        <SectionCard title="Meeting Info">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-xs text-gray-400 mb-1">Title *</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)}
                placeholder="Q4 Planning Sprint…" className="field text-sm" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Date *</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="field text-sm" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Type *</label>
              <select value={meetingType} onChange={(e) => setMeetingType(e.target.value)} className="field text-sm">
                <option value="">Select type…</option>
                {MEETING_TYPES.map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
          </div>
          <TagInput label="Tags" values={tags} onChange={setTags} placeholder="e.g. Q4, planning…" />
          <TagInput label="Attendees" values={attendees} onChange={setAttendees} placeholder="email@company.com…" />
        </SectionCard>

        {/* Agenda */}
        <SectionCard title="Agenda">
          <textarea
            value={agenda}
            onChange={(e) => setAgenda(e.target.value)}
            rows={4}
            placeholder="1. Topic one&#10;2. Topic two…"
            className="field text-sm resize-y"
          />
        </SectionCard>

        {/* Notes */}
        <SectionCard title="Notes">
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={5}
            placeholder="Key decisions, outcomes, discussion points…"
            className="field text-sm resize-y"
          />
        </SectionCard>

        {/* Action items */}
        <SectionCard title="Action Items" defaultOpen={true}>
          <ActionItemBuilder items={actionItems} onChange={setActionItems} attendees={attendees} />
        </SectionCard>

        {/* Submit */}
        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={() => navigate(-1)} className="btn-ghost">Cancel</button>
          <button
            type="submit"
            disabled={create.isPending}
            className="btn-accent flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {create.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            {create.isPending ? 'Creating…' : 'Create Meeting'}
          </button>
        </div>
      </form>
    </div>
  );
}
