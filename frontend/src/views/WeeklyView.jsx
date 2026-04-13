import { useSearchParams } from 'react-router-dom';
import { Loader2, RefreshCw } from 'lucide-react';
import WeekAccordion from '../components/WeekAccordion';
import { useMeetings, useDashboard } from '../hooks/useMeetings';

export default function WeeklyView({ openDrawer, addToast }) {
  const [params] = useSearchParams();
  const highlightId = params.get('highlight');

  const { data: meetings = [], isLoading: loadingMeetings, error: meetingsError, refetch } = useMeetings();
  const { data: dashboard } = useDashboard();

  const allActionItems = dashboard?.action_items ?? [];

  const handleMeetingClick = (meeting) => {
    openDrawer({ open: true, type: 'meeting', data: meeting });
  };

  if (loadingMeetings) {
    return (
      <div className="flex items-center justify-center h-full gap-2 text-gray-500">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span className="text-sm">Loading meetings…</span>
      </div>
    );
  }

  if (meetingsError) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3 text-center text-gray-500">
        <p className="text-sm text-red-400">Failed to load meetings.</p>
        <button onClick={refetch} className="btn-ghost text-sm flex items-center gap-1.5">
          <RefreshCw className="w-3.5 h-3.5" /> Retry
        </button>
      </div>
    );
  }

  return (
    <div className="px-6 py-5">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-bold text-gray-100">Weekly View</h1>
          <p className="text-sm text-gray-500 mt-0.5">{meetings.length} meeting{meetings.length !== 1 ? 's' : ''} across all weeks</p>
        </div>
        <button onClick={refetch} className="btn-ghost text-xs flex items-center gap-1.5">
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      <WeekAccordion
        meetings={meetings}
        allActionItems={allActionItems}
        onMeetingClick={handleMeetingClick}
        highlightId={highlightId}
      />
    </div>
  );
}
