'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { EmptyState } from './EmptyState';
import { Skeleton } from './Skeleton';

export interface DataTableColumn<T> {
  key: string;
  header: React.ReactNode;
  render?: (row: T, index: number) => React.ReactNode;
  align?: 'left' | 'center' | 'right';
  width?: string;
  className?: string;
  headerClassName?: string;
}

export interface DataTablePagination {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  rowKey: (row: T, index: number) => string | number;
  loading?: boolean;
  loadingRows?: number;
  emptyState?: React.ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  onRowClick?: (row: T) => void;
  stickyHeader?: boolean;
  pagination?: DataTablePagination;
  className?: string;
}

const ALIGN_CLASSES = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
};

export function DataTable<T>({
  columns,
  data,
  rowKey,
  loading = false,
  loadingRows = 5,
  emptyState,
  emptyTitle = 'No records found',
  emptyDescription = 'There is no data to display right now.',
  onRowClick,
  stickyHeader = true,
  pagination,
  className,
}: DataTableProps<T>) {
  if (!loading && data.length === 0) {
    if (emptyState) return <>{emptyState}</>;
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  const totalPages = pagination
    ? Math.max(1, Math.ceil(pagination.total / Math.max(1, pagination.pageSize)))
    : 1;
  const startItem = pagination
    ? Math.min(pagination.total, (pagination.page - 1) * pagination.pageSize + 1)
    : 0;
  const endItem = pagination
    ? Math.min(pagination.total, pagination.page * pagination.pageSize)
    : 0;

  return (
    <div
      className={twMerge(
        'bg-white border border-[#E4E4E7] rounded-2xl shadow-[0_1px_2px_rgba(24,24,27,0.04)] overflow-hidden',
        className
      )}
    >
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead
            className={clsx(
              'bg-[#FAFAFA] border-b border-[#E4E4E7]',
              stickyHeader && 'sticky top-0 z-10'
            )}
          >
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  style={col.width ? { width: col.width } : undefined}
                  className={twMerge(
                    clsx(
                      'px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-[#71717A] whitespace-nowrap',
                      ALIGN_CLASSES[col.align || 'left'],
                      col.headerClassName
                    )
                  )}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-[#E4E4E7]">
            {loading
              ? Array.from({ length: loadingRows }).map((_, rIdx) => (
                  <tr key={`skeleton-${rIdx}`}>
                    {columns.map((col) => (
                      <td key={col.key} className="px-4 py-3.5">
                        <Skeleton className="h-4 w-full max-w-[160px]" />
                      </td>
                    ))}
                  </tr>
                ))
              : data.map((row, rIdx) => {
                  const clickable = Boolean(onRowClick);
                  return (
                    <tr
                      key={rowKey(row, rIdx)}
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                      tabIndex={clickable ? 0 : undefined}
                      onKeyDown={
                        onRowClick
                          ? (e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                onRowClick(row);
                              }
                            }
                          : undefined
                      }
                      className={clsx(
                        'transition-colors',
                        clickable &&
                          'cursor-pointer hover:bg-[#FAFAFA] focus-visible:outline-none focus-visible:bg-[#FFF7ED]/60'
                      )}
                    >
                      {columns.map((col) => {
                        const rawVal = (row as Record<string, unknown>)[col.key];
                        const content = col.render
                          ? col.render(row, rIdx)
                          : rawVal !== undefined && rawVal !== null
                            ? String(rawVal)
                            : '—';

                        return (
                          <td
                            key={col.key}
                            className={twMerge(
                              clsx(
                                'px-4 py-3.5 text-sm text-[#18181B] align-middle',
                                ALIGN_CLASSES[col.align || 'left'],
                                col.className
                              )
                            )}
                          >
                            {content}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
          </tbody>
        </table>
      </div>

      {pagination && pagination.total > 0 && (
        <div className="px-4 py-3 border-t border-[#E4E4E7] bg-[#FAFAFA] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#71717A]">
          <div>
            Showing <span className="font-medium text-[#18181B] font-mono">{startItem}</span>–
            <span className="font-medium text-[#18181B] font-mono">{endItem}</span> of{' '}
            <span className="font-medium text-[#18181B] font-mono">{pagination.total}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => pagination.onPageChange(pagination.page - 1)}
              aria-label="Previous page"
              className="h-8 px-2.5 rounded-lg border border-[#E4E4E7] bg-white text-[#18181B] hover:bg-[#F4F4F5] disabled:opacity-45 disabled:pointer-events-none inline-flex items-center gap-1 font-medium transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              Prev
            </button>
            <span className="px-2.5 font-mono text-[#18181B]">
              {pagination.page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={pagination.page >= totalPages}
              onClick={() => pagination.onPageChange(pagination.page + 1)}
              aria-label="Next page"
              className="h-8 px-2.5 rounded-lg border border-[#E4E4E7] bg-white text-[#18181B] hover:bg-[#F4F4F5] disabled:opacity-45 disabled:pointer-events-none inline-flex items-center gap-1 font-medium transition-colors"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default DataTable;
