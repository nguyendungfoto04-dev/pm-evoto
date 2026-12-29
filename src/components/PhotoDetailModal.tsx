import {useEffect} from 'react';
import {X} from 'lucide-react';
import type {PhotoRecord} from '../types/evoto';

interface PhotoDetailModalProps {
  record: PhotoRecord | null;
  onClose: () => void;
}

export function PhotoDetailModal({record, onClose}: PhotoDetailModalProps) {
  useEffect(() => {
    if (!record) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [record, onClose]);

  if (!record) return null;

  const details: Array<{label: string; value: string; mono?: boolean}> = [
    {label: 'Photo', value: record.photo, mono: true},
    {label: 'Status', value: record.status},
    {label: 'Images', value: String(record.images), mono: true},
    {label: 'On disk', value: String(record.onDisk), mono: true},
    {label: 'Detail', value: record.detail},
    {label: 'Open in Evoto', value: record.isOpen ? 'Yes' : 'No'},
    {label: 'Total size', value: record.sizeLabel, mono: true},
    {label: 'Last modified', value: record.lastModified, mono: true},
  ];

  if (record.exportedAt) {
    details.push({label: 'Exported at', value: record.exportedAt, mono: true});
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="photo-detail-title"
    >
      <div
        className="win-window-shadow flex w-full max-w-[420px] flex-col bg-[#f4f4f4] text-[#1a1a1a]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex h-[32px] items-center justify-between border-b border-[#d5d5d5] bg-white px-3 select-none">
          <span id="photo-detail-title" className="truncate text-[12px] font-medium">
            Photo Details
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-6 w-8 items-center justify-center text-[#333333] hover:bg-[#e81123] hover:text-white transition-colors"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="p-4">
          <div className="border border-[#d0d0d0] bg-white">
            <dl className="divide-y divide-[#efefef] text-[12px]">
              {details.map((item) => (
                <div
                  key={item.label}
                  className="grid grid-cols-[120px_1fr] items-center gap-2 px-3 py-1.5"
                >
                  <dt className="text-[#555555]">{item.label}</dt>
                  <dd
                    className={`truncate text-[#1a1a1a] ${
                      item.mono ? 'font-mono text-[11.5px] tabular-nums' : ''
                    }`}
                  >
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        <div className="flex justify-end border-t border-[#d8d8d8] bg-[#efefef] px-3 py-2">
          <button
            type="button"
            onClick={onClose}
            className="win-btn h-[26px] min-w-[76px] px-3 text-[12px]"
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
}
