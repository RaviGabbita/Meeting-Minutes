import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, X, Loader2, CalendarRange, Tag, Users, Filter } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useSearch } from '../hooks/useSearch';
import StatusBadge from './StatusBadge';
import clsx from 'clsx';

export default function SearchBar({ isConnected }) {
  const [open, setOpen]     = useState(false);
  const [inputVal, setInputVal] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState({});
  const { results, isSearching, error, search, clear } = useSearch();
  const inputRef = useRef(null);
  const navigate = useNavigate();

  const handleSubmit = (e) => {
    e?.preventDefault();
    if (inputVal.trim()) {
      setOpen(true);
      search(inputVal.trim(), filters);
    }
  };

  const handleClear = () => {
    setInputVal('');
    clear();
    setOpen(false);
  };

  // Close on Escape
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') handleClear(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const goToMeeting = (meetingId) => {
    navigate(`/?highlight=${meetingId}`);
    handleClear();
  };

  const totalResults = results ? results.meetings.length + results.action_items.length : 0;

  return (
    <div className="relative w-full max-w-2xl mx-auto">
      <form onSubmit={handleSubmit} className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 pointer-events-none" />
        <input
          ref={inputRef}
          value={inputVal}
          onChange={(e) => setInputVal(e.target.value)}
          onFocus={() => results && setOpen(true)}
          placeholder={isConnected ? 'Semantic search across meetings & action items…' : 'Connect API key to search'}
          disabled={!isConnected}
          className={clsx(
            'field pl-9 pr-20 py-2 text-sm',
            !isConnected && 'opacity-40 cursor-not-allowed'
          )}
        />
        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={clsx(
              'p-1.5 rounded-md transition-colors',
              showFilters ? 'text-accent-400 bg-accent-500/10' : 'text-gray-500 hover:text-gray-300'
            )}
            title="Filters"
          >
            <Filter className="w-3.5 h-3.5" />
          </button>
          {inputVal && (
            <button type="button" onClick={handleClear} className="p-1.5 text-gray-500 hover:text-gray-300">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </form>

      {/* Filter row */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-2 p-3 glass rounded-lg flex flex-wrap gap-3 text-xs">
              <label className="flex items-center gap-1.5 text-gray-400">
                <CalendarRange className="w-3.5 h-3.5" />
                <span>From</span>
                <input type="date" className="field py-0.5 px-1 w-32 text-xs"
                  onChange={(e) => setFilters(f => ({ ...f, date_range: { ...f.date_range, from: e.target.value } }))} />
                <span>To</span>
                <input type="date" className="field py-0.5 px-1 w-32 text-xs"
                  onChange={(e) => setFilters(f => ({ ...f, date_range: { ...f.date_range, to: e.target.value } }))} />
              </label>
              <label className="flex items-center gap-1.5 text-gray-400">
                <Tag className="w-3.5 h-3.5" />
                <input placeholder="Tags (comma-sep)" className="field py-0.5 px-1 w-36 text-xs"
                  onChange={(e) => setFilters(f => ({ ...f, tags: e.target.value.split(',').map(t => t.trim()).filter(Boolean) }))} />
              </label>
              <label className="flex items-center gap-1.5 text-gray-400">
                <Users className="w-3.5 h-3.5" />
                <input placeholder="Attendees (comma-sep)" className="field py-0.5 px-1 w-40 text-xs"
                  onChange={(e) => setFilters(f => ({ ...f, attendees: e.target.value.split(',').map(t => t.trim()).filter(Boolean) }))} />
              </label>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Results dropdown */}
      <AnimatePresence>
        {open && (isSearching || results) && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.15 }}
            className="absolute top-full mt-2 left-0 right-0 glass-dark shadow-2xl z-50 max-h-[70vh] overflow-y-auto rounded-xl"
          >
            {isSearching && (
              <div className="flex items-center gap-2 p-4 text-gray-400 text-sm">
                <Loader2 className="w-4 h-4 animate-spin" /> Searching…
              </div>
            )}
            {error && <p className="p-4 text-sm text-red-400">{error}</p>}
            {results && !isSearching && (
              <>
                <div className="px-4 py-2 border-b border-gray-700/50 text-xs text-gray-500">
                  {totalResults} result{totalResults !== 1 ? 's' : ''}
                </div>
                {results.meetings.length > 0 && (
                  <Section title="Meetings">
                    {results.meetings.map((m) => (
                      <ResultRow
                        key={m.id}
                        title={m.title}
                        meta={`${m.date} · ${m.meeting_type}`}
                        excerpt={m.excerpt}
                        score={m.score}
                        tags={m.tags}
                        onClick={() => goToMeeting(m.id)}
                      />
                    ))}
                  </Section>
                )}
                {results.action_items.length > 0 && (
                  <Section title="Action Items">
                    {results.action_items.map((ai) => (
                      <ResultRow
                        key={ai.id}
                        title={ai.description}
                        meta={`${ai.owner} · due ${ai.due_date}`}
                        excerpt={ai.excerpt}
                        score={ai.score}
                        statusEl={<StatusBadge status={ai.status} />}
                        onClick={() => goToMeeting(ai.meeting_id)}
                      />
                    ))}
                  </Section>
                )}
                {totalResults === 0 && (
                  <div className="p-6 text-center text-gray-500 text-sm">No results found.</div>
                )}
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div>
      <p className="px-4 py-1.5 text-[10px] font-semibold uppercase tracking-widest text-gray-500 border-b border-gray-800">
        {title}
      </p>
      {children}
    </div>
  );
}

function ResultRow({ title, meta, excerpt, score, tags, statusEl, onClick }) {
  return (
    <button
      onClick={onClick}
      className="w-full text-left px-4 py-3 hover:bg-gray-800/60 transition-colors border-b border-gray-800/50 last:border-0 group"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-medium text-gray-200 group-hover:text-white line-clamp-1">{title}</span>
        <div className="flex items-center gap-2 shrink-0">
          {statusEl}
          <span className="text-[10px] font-mono text-accent-400 bg-accent-500/10 px-1.5 py-0.5 rounded">
            {(score * 100).toFixed(0)}%
          </span>
        </div>
      </div>
      <p className="text-xs text-gray-500 mt-0.5">{meta}</p>
      {excerpt && <p className="text-xs text-gray-400 mt-1 line-clamp-2">{excerpt}</p>}
      {tags?.length > 0 && (
        <div className="flex gap-1 mt-1 flex-wrap">
          {tags.slice(0, 4).map((t) => (
            <span key={t} className="text-[10px] px-1.5 py-0.5 rounded bg-accent-500/10 text-accent-300">
              {t}
            </span>
          ))}
        </div>
      )}
    </button>
  );
}
