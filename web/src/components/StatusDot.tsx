import { PROVIDER_STATUS } from '../lib/status';
import type { ProviderStatus } from '../lib/types';

export function StatusDot({
  status,
  pulse = true,
  size = 8,
}: {
  status: ProviderStatus;
  pulse?: boolean;
  size?: number;
}) {
  const s = PROVIDER_STATUS[status];
  return (
    <span
      role="img"
      aria-label={s.label}
      title={s.label}
      className={`inline-block shrink-0 rounded-full ${pulse && status === 'up' ? 'pulse-dot' : ''}`}
      style={{ width: size, height: size, background: s.color, color: s.color }}
    />
  );
}

export function StatusBadge({ status }: { status: ProviderStatus }) {
  const s = PROVIDER_STATUS[status];
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium"
      style={{ color: s.color, background: `color-mix(in srgb, ${s.color} 14%, transparent)` }}
    >
      <span aria-hidden>{s.icon}</span>
      {s.label}
    </span>
  );
}
