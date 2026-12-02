import React from 'react';
import {
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  AlertTriangle,
  PhoneForwarded,
  PhoneOff,
  RotateCw,
} from 'lucide-react';
import { Badge } from '@/components/ui';
import { formatEventDateTime } from '@/lib/utils/dateTime';

export function formatDuration(seconds: number) {
  if (!seconds || seconds <= 0) return '0s';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

export function formatDateTime(dateStr?: string) {
  if (!dateStr) return '—';
  return formatEventDateTime(dateStr, true);
}

export function formatInr(value: number | string | undefined | null) {
  return `₹${Number(value || 0).toFixed(2)}`;
}

export function maskDestination(dest?: string | null) {
  if (!dest) return 'Not configured';
  return dest.length > 5 ? dest.slice(0, 3) + '••••' + dest.slice(-4) : dest;
}

function sentenceCase(value: string) {
  const s = (value || '').replace(/_/g, ' ').toLowerCase();
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function StatusBadge({ status }: { status: string }) {
  const s = (status || '').toUpperCase();
  switch (s) {
    case 'COMPLETED':
      return (
        <Badge variant="success" icon={<CheckCircle2 className="w-3 h-3" aria-hidden="true" />}>
          Completed
        </Badge>
      );
    case 'IN_PROGRESS':
    case 'CONNECTED':
      return (
        <Badge
          variant="info"
          icon={<Clock className="w-3 h-3 motion-safe:animate-spin" aria-hidden="true" />}
        >
          In progress
        </Badge>
      );
    case 'RINGING':
    case 'INITIATED':
      return (
        <Badge variant="warning" icon={<Clock className="w-3 h-3" aria-hidden="true" />}>
          {s === 'RINGING' ? 'Ringing' : 'Initiated'}
        </Badge>
      );
    case 'BUSY':
      return (
        <Badge variant="orange" icon={<AlertCircle className="w-3 h-3" aria-hidden="true" />}>
          Busy
        </Badge>
      );
    case 'NO_ANSWER':
      return (
        <Badge variant="neutral" icon={<XCircle className="w-3 h-3" aria-hidden="true" />}>
          No answer
        </Badge>
      );
    case 'FAILED':
    case 'REJECTED':
    case 'CANCELLED':
      return (
        <Badge variant="error" icon={<XCircle className="w-3 h-3" aria-hidden="true" />}>
          {sentenceCase(s)}
        </Badge>
      );
    default:
      return <Badge variant="neutral">{sentenceCase(status || 'Unknown')}</Badge>;
  }
}

export function SyncBadge({ syncStatus }: { syncStatus: string }) {
  const s = (syncStatus || '').toUpperCase();
  switch (s) {
    case 'SYNCED':
    case 'COMPLETED':
      return (
        <Badge variant="success" icon={<CheckCircle2 className="w-2.5 h-2.5" aria-hidden="true" />}>
          Synced
        </Badge>
      );
    case 'PENDING':
      return (
        <Badge variant="warning" icon={<Clock className="w-2.5 h-2.5" aria-hidden="true" />}>
          Pending
        </Badge>
      );
    case 'FAILED':
      return (
        <Badge variant="error" icon={<AlertCircle className="w-2.5 h-2.5" aria-hidden="true" />}>
          Sync failed
        </Badge>
      );
    default:
      return s ? <Badge variant="neutral">{sentenceCase(s)}</Badge> : null;
  }
}

export function TransferBadge({
  transferStatus,
  dest,
}: {
  transferStatus?: string | null;
  dest?: string | null;
}) {
  if (!transferStatus || transferStatus === 'NOT_REQUESTED') return null;
  const s = transferStatus.toUpperCase();
  switch (s) {
    case 'TRANSFERRED':
    case 'COMPLETED':
      return (
        <Badge
          variant="success"
          icon={<PhoneForwarded className="w-2.5 h-2.5" aria-hidden="true" />}
          title={dest ? `Call transferred to ${dest}` : 'Call transferred'}
        >
          Transferred
        </Badge>
      );
    case 'INITIATED':
      return (
        <Badge
          variant="warning"
          icon={<RotateCw className="w-2.5 h-2.5 motion-safe:animate-spin" aria-hidden="true" />}
          title={dest ? `Transferring to ${dest}` : 'Transfer initiated'}
        >
          Transferring
        </Badge>
      );
    case 'REQUESTED':
      return (
        <Badge variant="info" icon={<PhoneForwarded className="w-2.5 h-2.5" aria-hidden="true" />}>
          Transfer requested
        </Badge>
      );
    case 'BUSY':
      return (
        <Badge variant="orange" icon={<PhoneOff className="w-2.5 h-2.5" aria-hidden="true" />}>
          Transfer busy
        </Badge>
      );
    case 'NO_ANSWER':
      return (
        <Badge variant="neutral" icon={<Clock className="w-2.5 h-2.5" aria-hidden="true" />}>
          Transfer unanswered
        </Badge>
      );
    case 'FAILED':
    case 'REJECTED':
      return (
        <Badge variant="error" icon={<AlertTriangle className="w-2.5 h-2.5" aria-hidden="true" />}>
          Transfer failed
        </Badge>
      );
    default:
      return null;
  }
}
