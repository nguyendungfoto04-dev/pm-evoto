import {ChevronDown, ChevronUp} from 'lucide-react';
import type {PhotoRecord, PhotoStatus, SortColumn, SortDirection} from '../types/evoto';

interface PhotoListViewProps {
  rows: PhotoRecord[];
  selectedId: string | null;
  isScanning: boolean;
  sortColumn: SortColumn;
  sortDirection: SortDirection;
  onSelectRow: (id: string) => void;
  onOpenDetail: (record: PhotoRecord) => void;
  onSort: (column: SortColumn) => void;
  onScanNow: () => void;
}

const STATUS_TEXT_COLOR: Record<PhotoStatus, string> = {
  Ready: 'text-[#1565c0]',
  Pending: 'text-[#9a6700]',
  Exporting: 'text-[#0078d7]',
  Exported: 'text-[#16794f]',
};

const COLUMNS: Array<{
  key: SortColumn;
  label: string;
  align: 'left' | 'right';
  widthClass: string;
}> = [
  {key: 'photo', label: 'Photo', align: 'left', widthClass: 'w-[28%]'},
  {key: 'status', label: 'Status', align: 'left', widthClass: 'w-[16%]'},
  {key: 'images', label: 'Images', align: 'right', widthClass: 'w-[13%]'},
  {key: 'onDisk', label: 'On disk', align: 'right', widthClass: 'w-[13%]'},
  {key: 'detail', label: 'Detail', align: 'left', widthClass: 'w-[30%]'},
];

export function PhotoListView({
  rows,
  selectedId,
  isScanning,
  sortColumn,
  sortDirection,
  onSelectRow,
  onOpenDetail,
  onSort,
  onScanNow,
}: PhotoListViewProps) {
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (rows.length === 0) return;
    const currentIndex = rows.findIndex((r) => r.id === selectedId);

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const nextIndex = currentIndex < 0 ? 0 : Math.min(rows.length - 1, currentIndex + 1);
      onSelectRow(rows[nextIndex].id);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prevIndex = currentIndex < 0 ? 0 : Math.max(0, currentIndex - 1);
      onSelectRow(rows[prevIndex].id);
    } else if (event.key === 'Home') {
      event.preventDefault();
      onSelectRow(rows[0].id);
    } else if (event.key === 'End') {
      event.preventDefault();
      onSelectRow(rows[rows.length - 1].id);
    } else if (event.key === 'Enter' && currentIndex >= 0) {
      event.preventDefault();
      onOpenDetail(rows[currentIndex]);
    }
  };

  return (
    <div
      role="region"
      aria-label="Photo list"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="flex flex-1 min-h-[260px] flex-col overflow-hidden border border-[#7a7a7a] bg-white focus:outline-none focus-visible:ring-1 focus-visible:ring-[#0078d7]"
    >
      <div className="flex-1 overflow-auto">
        <table className="w-full min-w-[600px] border-collapse text-left text-[12px]">
          <thead className="win-listview-header sticky top-0 z-10 select-none">
            <tr>
              {COLUMNS.map((col, idx) => {
                const isActive = sortColumn === col.key;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={`${col.widthClass} h-[26px] px-2.5 font-normal text-[#333333] ${
                      idx < COLUMNS.length - 1 ? 'border-r border-[#e5e5e5]' : ''
                    } ${col.align === 'right' ? 'text-right' : 'text-left'}`}
                  >
                    <button
                      type="button"
                      onClick={() => onSort(col.key)}
                      className={`flex w-full items-center gap-1 whitespace-nowrap ${
                        col.align === 'right' ? 'justify-end' : 'justify-start'
                      } focus:outline-none`}
                    >
                      <span>{col.label}</span>
                      {isActive ? (
                        sortDirection === 'asc' ? (
                          <ChevronUp className="h-3 w-3 text-[#555555]" strokeWidth={1.75} />
                        ) : (
                          <ChevronDown className="h-3 w-3 text-[#555555]" strokeWidth={1.75} />
                        )
                      ) : (
                        <span className="h-3 w-3" aria-hidden="true" />
                      )}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody>
            {isScanning && rows.length === 0 ? (
              Array.from({length: 4}).map((_, idx) => (
                <tr key={`skeleton-${idx}`} className="h-[26px] border-b border-[#f0f0f0]">
                  <td className="px-2.5"><div className="h-3 w-32 animate-pulse bg-[#ececec]" /></td>
                  <td className="px-2.5"><div className="h-3 w-14 animate-pulse bg-[#ececec]" /></td>
                  <td className="px-2.5 text-right"><div className="ml-auto h-3 w-6 animate-pulse bg-[#ececec]" /></td>
                  <td className="px-2.5 text-right"><div className="ml-auto h-3 w-6 animate-pulse bg-[#ececec]" /></td>
                  <td className="px-2.5"><div className="h-3 w-24 animate-pulse bg-[#ececec]" /></td>
                </tr>
              ))
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center">
                  <p className="text-[12.5px] text-[#4a4a4a]">
                    No matching photos in the current view.
                  </p>
                  <button
                    type="button"
                    onClick={onScanNow}
                    className="win-btn mt-3 h-[26px] px-4 text-[12px]"
                  >
                    Scan open photos
                  </button>
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const isSelected = row.id === selectedId;
                return (
                  <tr
                    key={row.id}
                    aria-selected={isSelected}
                    onClick={() => onSelectRow(row.id)}
                    onDoubleClick={() => onOpenDetail(row)}
                    className={`h-[26px] cursor-default select-none border-b border-[#f2f2f2] transition-colors duration-75 ${
                      isSelected
                        ? 'bg-[#0078d7] text-white'
                        : 'text-[#1a1a1a] hover:bg-[#e5f3ff]'
                    }`}
                  >
                    <td className="truncate px-2.5 font-mono text-[11.5px]">
                      {row.photo}
                    </td>
                    <td
                      className={`px-2.5 font-medium whitespace-nowrap ${
                        isSelected ? 'text-white' : STATUS_TEXT_COLOR[row.status]
                      }`}
                    >
                      {row.status}
                    </td>
                    <td className="px-2.5 text-right font-mono text-[11.5px] tabular-nums">
                      {row.images}
                    </td>
                    <td className="px-2.5 text-right font-mono text-[11.5px] tabular-nums">
                      {row.onDisk}
                    </td>
                    <td
                      className={`truncate px-2.5 text-[12px] ${
                        isSelected ? 'text-white/95' : 'text-[#3f3f3f]'
                      }`}
                    >
                      {row.detail}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
