import { getStatusBadgeMeta } from '../utils/formatters.js';

export function StatusBadge({ status, labelOverride }) {
  const meta = getStatusBadgeMeta(status);
  return (
    <span
      role="status"
      className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full font-label text-label-md shrink-0 whitespace-nowrap ${meta.className}`}
    >
      {meta.icon ? (
        <span className="material-symbols-outlined text-label-md" aria-hidden="true">
          {meta.icon}
        </span>
      ) : (
        <span className={`w-1.5 h-1.5 rounded-full ${meta.dotColor}`} aria-hidden="true" />
      )}
      <span>{labelOverride || meta.label}</span>
    </span>
  );
}
