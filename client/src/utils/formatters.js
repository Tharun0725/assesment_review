export function formatRelativeTime(isoDate) {
  if (!isoDate) return '—';
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const minutes = Math.max(0, Math.floor(diffMs / 60000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function formatTimestamp(isoDate) {
  if (!isoDate) return '—';
  return new Date(isoDate).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const SEVERITY_META = {
  SEV1: { label: 'SEV1 · Critical', className: 'badge-sev1' },
  SEV2: { label: 'SEV2 · High', className: 'badge-sev2' },
  SEV3: { label: 'SEV3 · Medium', className: 'badge-sev3' },
  SEV4: { label: 'SEV4 · Low', className: 'badge-sev4' },
};

export const STATUS_META = {
  open: { label: 'Open', className: 'status-open' },
  investigating: { label: 'Investigating', className: 'status-investigating' },
  mitigated: { label: 'Mitigated', className: 'status-mitigated' },
  resolved: { label: 'Resolved', className: 'status-resolved' },
};

export const HEALTH_META = {
  healthy: { label: 'Healthy', className: 'health-healthy' },
  degraded: { label: 'Degraded', className: 'health-degraded' },
  outage: { label: 'Outage', className: 'health-outage' },
};
