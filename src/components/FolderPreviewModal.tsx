import {useEffect, useState} from 'react';
import {Check, Copy, FileImage, FolderOpen, X} from 'lucide-react';
import type {ExportedFileEntry} from '../types/evoto';

interface FolderPreviewModalProps {
  isOpen: boolean;
  folderPath: string;
  entries: ExportedFileEntry[];
  onClose: () => void;
}

export function FolderPreviewModal({
  isOpen,
  folderPath,
  entries,
  onClose,
}: FolderPreviewModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopyPath = async () => {
    try {
      await navigator.clipboard.writeText(folderPath);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="folder-modal-title"
    >
      <div
        className="win-window-shadow flex w-full max-w-[640px] flex-col bg-[#f4f4f4] text-[#1a1a1a]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Title bar */}
        <div className="flex h-[32px] items-center justify-between border-b border-[#d5d5d5] bg-white px-3 select-none">
          <div className="flex items-center gap-2 min-w-0">
            <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[#c9921c]" strokeWidth={1.75} />
            <span id="folder-modal-title" className="truncate text-[12px] font-medium">
              Export Folder Preview
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-6 w-8 items-center justify-center text-[#333333] hover:bg-[#e81123] hover:text-white transition-colors"
          >
            <X className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>

        {/* Address bar */}
        <div className="flex items-center gap-2 border-b border-[#dcdcdc] bg-[#f8f8f8] px-3 py-2">
          <span className="text-[11.5px] text-[#555555] shrink-0">Path:</span>
          <div className="flex-1 min-w-0 truncate border border-[#c6c6c6] bg-white px-2 py-1 font-mono text-[11.5px] text-[#1a1a1a]">
            {folderPath}
          </div>
          <button
            type="button"
            onClick={handleCopyPath}
            className="win-btn flex h-[26px] items-center gap-1.5 px-2.5 text-[11.5px] whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#16794f]" strokeWidth={2} />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>Copy path</span>
              </>
            )}
          </button>
        </div>

        {/* Contents list */}
        <div className="p-3">
          <div className="max-h-[260px] overflow-auto border border-[#b0b0b0] bg-white">
            <table className="w-full border-collapse text-left text-[12px]">
              <thead className="win-listview-header sticky top-0 select-none">
                <tr>
                  <th className="h-[24px] border-r border-[#e5e5e5] px-2.5 font-normal text-[#333333]">
                    File name
                  </th>
                  <th className="h-[24px] border-r border-[#e5e5e5] px-2.5 font-normal text-[#333333]">
                    Exported at
                  </th>
                  <th className="h-[24px] px-2.5 text-right font-normal text-[#333333]">
                    Size
                  </th>
                </tr>
              </thead>
              <tbody>
                {entries.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-3 py-8 text-center text-[12px] text-[#5c5c5c]">
                      No exported files recorded in this folder yet.
                    </td>
                  </tr>
                ) : (
                  entries.map((item) => (
                    <tr
                      key={`${item.name}-${item.exportedAt}`}
                      className="h-[25px] border-b border-[#f2f2f2] hover:bg-[#e5f3ff]"
                    >
                      <td className="px-2.5 font-mono text-[11.5px]">
                        <div className="flex items-center gap-1.5">
                          <FileImage className="h-3.5 w-3.5 shrink-0 text-[#4b78a8]" strokeWidth={1.75} />
                          <span className="truncate">{item.name}</span>
                        </div>
                      </td>
                      <td className="px-2.5 font-mono text-[11px] text-[#4a4a4a] tabular-nums whitespace-nowrap">
                        {item.exportedAt}
                      </td>
                      <td className="px-2.5 text-right font-mono text-[11px] text-[#4a4a4a] tabular-nums whitespace-nowrap">
                        {item.sizeLabel}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11.5px] text-[#555555]">
            Browsers cannot open Windows File Explorer directly. Copy the path above to open it locally.
          </p>
        </div>

        {/* Footer buttons */}
        <div className="flex items-center justify-between border-t border-[#d8d8d8] bg-[#efefef] px-3 py-2">
          <span className="text-[11.5px] text-[#4a4a4a] tabular-nums">
            {entries.length} item(s)
          </span>
          <button
            type="button"
            onClick={onClose}
            className="win-btn h-[26px] min-w-[76px] px-3 text-[12px]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
