import { AGENT_META } from '../utils/constants.js';
import { StatusBadge } from './StatusBadge.jsx';

const AGENT_STATUS_LABELS = {
  idle: { status: 'draft', label: 'Waiting' },
  waiting: { status: 'draft', label: 'Standby' },
  working: { status: 'reviewing', label: 'Working' },
  done: { status: 'approved', label: 'Done' },
  flagged: { status: 'needs_fix', label: 'Flagged' },
  skipped: { status: 'draft', label: 'Disabled' },
  error: { status: 'needs_fix', label: 'Error' },
};

export default function AgentCard({ agentKey, status = 'idle', summary, activeMessage }) {
  const meta = AGENT_META[agentKey] || AGENT_META.mastermind;
  const badge = AGENT_STATUS_LABELS[status] || AGENT_STATUS_LABELS.idle;
  const isWorking = status === 'working';

  return (
    <article
      style={{
        transform: isWorking ? 'perspective(900px) translate3d(0, -4px, 12px)' : 'perspective(900px) translate3d(0, 0, 0)',
      }}
      className={`bg-surface-container-lowest border rounded-lg p-gutter-lg card-shadow flex flex-col gap-gutter-sm transition-all duration-300 ease-out ${
        isWorking ? 'border-primary ring-2 ring-primary/15 shadow-lg' : 'border-outline-variant'
      }`}
    >
      <div className="flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm min-w-0">
          <span
            className={`w-10 h-10 rounded-full ${meta.bgClass} text-on-primary flex items-center justify-center shrink-0 ${
              isWorking ? 'animate-pulse' : ''
            }`}
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              {meta.icon}
            </span>
          </span>
          <div className="min-w-0">
            <h2 className="font-title text-title-md text-on-surface truncate">{meta.name}</h2>
            <p className="font-label text-label-md text-on-surface-variant truncate">{meta.subtitle}</p>
          </div>
        </div>
        <StatusBadge status={badge.status} labelOverride={badge.label} />
      </div>
      <p className="font-body text-body-md text-on-surface-variant">
        {activeMessage || summary}
      </p>
    </article>
  );
}
