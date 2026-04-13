import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, AlertCircle, CheckCircle, Info } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import clsx from 'clsx';

const ICONS = {
  error:   <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />,
  success: <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />,
  info:    <Info className="w-4 h-4 text-accent-400 shrink-0" />,
};

export default function Toast({ id, type = 'info', title, message, action, onDismiss }) {
  const navigate = useNavigate();

  useEffect(() => {
    const t = setTimeout(onDismiss, 6000);
    return () => clearTimeout(t);
  }, [onDismiss]);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: 64, scale: 0.95 }}
      animate={{ opacity: 1, x: 0,  scale: 1 }}
      exit={{    opacity: 0, x: 64, scale: 0.9  }}
      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
      className={clsx(
        'w-80 glass-dark shadow-xl p-4 flex gap-3 items-start',
        type === 'error'   && 'border-red-500/40',
        type === 'success' && 'border-emerald-500/40',
      )}
    >
      {ICONS[type] ?? ICONS.info}
      <div className="flex-1 min-w-0">
        {title && <p className="text-sm font-semibold text-gray-100 truncate">{title}</p>}
        {message && <p className="text-xs text-gray-400 mt-0.5">{message}</p>}
        {action && (
          <button
            onClick={() => { navigate(action.href); onDismiss(); }}
            className="text-xs text-accent-400 hover:text-accent-300 mt-1 underline underline-offset-2"
          >
            {action.label}
          </button>
        )}
      </div>
      <button onClick={onDismiss} className="text-gray-500 hover:text-gray-300 transition-colors mt-0.5">
        <X className="w-3.5 h-3.5" />
      </button>
    </motion.div>
  );
}

export function ToastContainer({ toasts, dismiss }) {
  return (
    <div className="fixed top-4 right-4 z-[60] flex flex-col gap-2 pointer-events-none">
      <AnimatePresence mode="popLayout">
        {toasts.map((t) => (
          <div key={t.id} className="pointer-events-auto">
            <Toast {...t} onDismiss={() => dismiss(t.id)} />
          </div>
        ))}
      </AnimatePresence>
    </div>
  );
}
