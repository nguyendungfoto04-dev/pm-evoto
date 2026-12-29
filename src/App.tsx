import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Maximize2, Minimize2, Minus} from 'lucide-react';
import {FolderPreviewModal} from './components/FolderPreviewModal';
import {LocationsGroupBox} from './components/LocationsGroupBox';
import {PhotoDetailModal} from './components/PhotoDetailModal';
import {PhotoListView} from './components/PhotoListView';
import {INITIAL_SAMPLE_PHOTOS, RESCAN_EXTRA_PHOTOS} from './data/mockPhotos';
import {
  DEFAULT_LOCATIONS,
  type EvotoLocations,
  type ExportedFileEntry,
  type PhotoFilterMode,
  type PhotoRecord,
  type SortColumn,
  type SortDirection,
} from './types/evoto';
import {
  buildPhotoRecordsFromFiles,
  formatBytes,
  formatTimestamp,
  readImagesFromDirectoryHandle,
  type SelectedFileResult,
  type SelectedFolderResult,
} from './utils/filePicker';

const STORAGE_KEY = 'evoto-preview-export-prefs-v1';

interface StoredPrefs {
  locations: EvotoLocations;
  filterMode: PhotoFilterMode;
  waitForPending: number;
}

function loadPrefs(): StoredPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        locations: DEFAULT_LOCATIONS,
        filterMode: 'live',
        waitForPending: 0,
      };
    }
    const parsed = JSON.parse(raw) as Partial<StoredPrefs>;
    return {
      locations: {
        workspace: parsed.locations?.workspace || DEFAULT_LOCATIONS.workspace,
        exportFolder: parsed.locations?.exportFolder || DEFAULT_LOCATIONS.exportFolder,
        database: parsed.locations?.database || DEFAULT_LOCATIONS.database,
      },
      filterMode:
        parsed.filterMode === 'all' || parsed.filterMode === 'ready' || parsed.filterMode === 'live'
          ? parsed.filterMode
          : 'live',
      waitForPending:
        typeof parsed.waitForPending === 'number' && parsed.waitForPending >= 0
          ? Math.min(300, Math.floor(parsed.waitForPending))
          : 0,
    };
  } catch {
    return {
      locations: DEFAULT_LOCATIONS,
      filterMode: 'live',
      waitForPending: 0,
    };
  }
}

function AppIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect x="1" y="1" width="14" height="14" rx="2.5" fill="#0078D7" />
      <rect x="3.5" y="4" width="9" height="6" rx="0.75" fill="#FFFFFF" fillOpacity="0.92" />
      <path d="M5 8.8L6.8 6.9L8.2 8.2L9.4 7.1L11 8.8H5Z" fill="#0078D7" />
      <path
        d="M8 10.6V13.2M8 13.2L6.3 11.6M8 13.2L9.7 11.6"
        stroke="#FFFFFF"
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export default function App() {
  const initialPrefs = useMemo(() => loadPrefs(), []);

  const [locations, setLocations] = useState<EvotoLocations>(initialPrefs.locations);
  const [filterMode, setFilterMode] = useState<PhotoFilterMode>(initialPrefs.filterMode);
  const [waitForPending, setWaitForPending] = useState<number>(initialPrefs.waitForPending);

  const [photos, setPhotos] = useState<PhotoRecord[]>(INITIAL_SAMPLE_PHOTOS);
  const [selectedId, setSelectedId] = useState<string | null>(INITIAL_SAMPLE_PHOTOS[0]?.id ?? null);
  const [sortColumn, setSortColumn] = useState<SortColumn>('photo');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  const [statusText, setStatusText] = useState<string>('Ready');
  const [isScanning, setIsScanning] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);

  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [detailRecord, setDetailRecord] = useState<PhotoRecord | null>(null);

  const [exportedEntries, setExportedEntries] = useState<ExportedFileEntry[]>(() =>
    INITIAL_SAMPLE_PHOTOS.filter((p) => p.status === 'Exported').map((p) => ({
      name: `${p.photo.replace(/\.[^.]+$/, '')}_preview.jpg`,
      sizeLabel: p.sizeLabel,
      exportedAt: p.exportedAt ?? p.lastModified,
      sourcePhoto: p.photo,
    })),
  );

  const workspaceHandleRef = useRef<FileSystemDirectoryHandle | null>(null);
  const localWorkspaceFilesRef = useRef<File[] | null>(null);
  const scanCountRef = useRef(0);
  const isBusy = isScanning || isExporting;

  useEffect(() => {
    try {
      const payload: StoredPrefs = {locations, filterMode, waitForPending};
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [locations, filterMode, waitForPending]);

  const filteredAndSortedRows = useMemo(() => {
    const filtered = photos.filter((item) => {
      if (filterMode === 'all') return true;
      if (filterMode === 'ready') return item.status === 'Ready';
      // live = currently open photos in Evoto workspace
      return item.isOpen || item.status === 'Exporting';
    });

    const sorted = [...filtered].sort((a, b) => {
      let cmp = 0;
      switch (sortColumn) {
        case 'photo':
          cmp = a.photo.localeCompare(b.photo);
          break;
        case 'status':
          cmp = a.status.localeCompare(b.status);
          break;
        case 'images':
          cmp = a.images - b.images;
          break;
        case 'onDisk':
          cmp = a.onDisk - b.onDisk;
          break;
        case 'detail':
          cmp = a.detail.localeCompare(b.detail);
          break;
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });

    return sorted;
  }, [photos, filterMode, sortColumn, sortDirection]);

  useEffect(() => {
    if (filteredAndSortedRows.length === 0) {
      if (selectedId !== null) setSelectedId(null);
      return;
    }
    if (!selectedId || !filteredAndSortedRows.some((r) => r.id === selectedId)) {
      setSelectedId(filteredAndSortedRows[0].id);
    }
  }, [filteredAndSortedRows, selectedId]);

  const selectedRecord = useMemo(
    () => filteredAndSortedRows.find((r) => r.id === selectedId) ?? null,
    [filteredAndSortedRows, selectedId],
  );

  const isModifiedLocations =
    locations.workspace !== DEFAULT_LOCATIONS.workspace ||
    locations.exportFolder !== DEFAULT_LOCATIONS.exportFolder ||
    locations.database !== DEFAULT_LOCATIONS.database;

  const handleChangeLocation = useCallback((key: keyof EvotoLocations, value: string) => {
    setLocations((prev) => ({...prev, [key]: value}));
    if (key === 'workspace') {
      workspaceHandleRef.current = null;
      localWorkspaceFilesRef.current = null;
    }
  }, []);

  const handleWorkspaceFolderPicked = useCallback((result: SelectedFolderResult) => {
    workspaceHandleRef.current = result.handle ?? null;
    localWorkspaceFilesRef.current = result.files;
    setLocations((prev) => ({...prev, workspace: result.displayPath}));
    const records = buildPhotoRecordsFromFiles(result.files);
    if (records.length > 0) {
      setPhotos(records);
      setSelectedId(records[0].id);
      setStatusText(`Found ${records.length} photo(s)`);
    } else {
      setStatusText(`Selected folder: ${result.displayPath}`);
    }
  }, []);

  const handleExportFolderPicked = useCallback((result: SelectedFolderResult) => {
    setLocations((prev) => ({...prev, exportFolder: result.displayPath}));
    if (result.files.length > 0) {
      const folderEntries: ExportedFileEntry[] = result.files.slice(0, 100).map((file) => ({
        name: file.name,
        sizeLabel: formatBytes(file.size),
        exportedAt: formatTimestamp(new Date(file.lastModified)),
        sourcePhoto: file.name,
      }));
      setExportedEntries(folderEntries);
    }
    setStatusText(`Export folder set to ${result.displayPath}`);
  }, []);

  const handleDatabaseFilePicked = useCallback((result: SelectedFileResult) => {
    setLocations((prev) => ({...prev, database: result.displayPath}));
    setStatusText(`Database selected: ${result.displayPath}`);
  }, []);

  const handleResetDefaults = () => {
    workspaceHandleRef.current = null;
    localWorkspaceFilesRef.current = null;
    setLocations(DEFAULT_LOCATIONS);
    setFilterMode('live');
    setWaitForPending(0);
    setPhotos(INITIAL_SAMPLE_PHOTOS);
    setSelectedId(INITIAL_SAMPLE_PHOTOS[0]?.id ?? null);
    setExportedEntries(
      INITIAL_SAMPLE_PHOTOS.filter((p) => p.status === 'Exported').map((p) => ({
        name: `${p.photo.replace(/\.[^.]+$/, '')}_preview.jpg`,
        sizeLabel: p.sizeLabel,
        exportedAt: p.exportedAt ?? p.lastModified,
        sourcePhoto: p.photo,
      })),
    );
    setStatusText('Ready');
  };

  const handleSort = (column: SortColumn) => {
    if (sortColumn === column) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortColumn(column);
      setSortDirection('asc');
    }
  };

  const handleScanOpenPhotos = async () => {
    if (isBusy) return;
    setIsScanning(true);
    setStatusText('Scanning...');

    await sleep(480);

    try {
      let nextPhotos: PhotoRecord[] = [];

      if (workspaceHandleRef.current) {
        const freshFiles = await readImagesFromDirectoryHandle(workspaceHandleRef.current);
        localWorkspaceFilesRef.current = freshFiles;
        nextPhotos = buildPhotoRecordsFromFiles(freshFiles);
      } else if (localWorkspaceFilesRef.current) {
        nextPhotos = buildPhotoRecordsFromFiles(localWorkspaceFilesRef.current);
      } else {
        scanCountRef.current += 1;
        const mergedMap = new Map<string, PhotoRecord>();
        for (const p of photos) {
          mergedMap.set(p.id, p);
        }
        // On subsequent scans, discover additional workspace items and refresh disk counts
        if (scanCountRef.current >= 1) {
          for (const extra of RESCAN_EXTRA_PHOTOS) {
            if (!mergedMap.has(extra.id)) {
              mergedMap.set(extra.id, extra);
            }
          }
        }
        nextPhotos = Array.from(mergedMap.values());
      }

      setPhotos(nextPhotos);

      const visibleCount = nextPhotos.filter((item) => {
        if (filterMode === 'all') return true;
        if (filterMode === 'ready') return item.status === 'Ready';
        return item.isOpen;
      }).length;

      setStatusText(`Found ${visibleCount} photo(s)`);
    } catch {
      setStatusText('Scan failed');
    } finally {
      setIsScanning(false);
    }
  };

  const handleExportReadyPhotos = async () => {
    if (isBusy) return;

    const visibleNow = photos.filter((item) => {
      if (filterMode === 'all') return true;
      if (filterMode === 'ready') return item.status === 'Ready';
      return item.isOpen;
    });

    const hasPending = visibleNow.some((p) => p.status === 'Pending');
    let workingPhotos = [...photos];

    setIsExporting(true);

    try {
      // Wait for pending items if requested and present
      if (hasPending && waitForPending > 0 && filterMode !== 'ready') {
        const secondsToWait = Math.min(waitForPending, 10);
        for (let remaining = secondsToWait; remaining > 0; remaining -= 1) {
          setStatusText(`Waiting for pending (${remaining}s)...`);
          await sleep(1000);
        }

        const pendingIds = new Set(
          visibleNow.filter((p) => p.status === 'Pending').map((p) => p.id),
        );
        workingPhotos = workingPhotos.map((p) =>
          pendingIds.has(p.id)
            ? {
                ...p,
                status: 'Ready',
                onDisk: p.images,
                detail: `${p.images} image(s)`,
              }
            : p,
        );
        setPhotos(workingPhotos);
      }

      const targets = workingPhotos.filter((item) => {
        const matchesFilter =
          filterMode === 'all' ? true : filterMode === 'ready' ? true : item.isOpen;
        return matchesFilter && item.status === 'Ready';
      });

      if (targets.length === 0) {
        setStatusText('No ready photos to export');
        return;
      }

      const newExported: ExportedFileEntry[] = [];

      for (let i = 0; i < targets.length; i += 1) {
        const target = targets[i];
        setStatusText(`Exporting ${i + 1}/${targets.length}...`);
        setSelectedId(target.id);

        setPhotos((prev) =>
          prev.map((row) => (row.id === target.id ? {...row, status: 'Exporting'} : row)),
        );

        await sleep(520);

        const nowStamp = formatTimestamp();
        setPhotos((prev) =>
          prev.map((row) =>
            row.id === target.id
              ? {
                  ...row,
                  status: 'Exported',
                  onDisk: row.images,
                  detail: `${row.images} image(s)`,
                  exportedAt: nowStamp,
                }
              : row,
          ),
        );

        newExported.push({
          name: `${target.photo.replace(/\.[^.]+$/, '')}_preview.jpg`,
          sizeLabel: target.sizeLabel,
          exportedAt: nowStamp,
          sourcePhoto: target.photo,
        });
      }

      setExportedEntries((prev) => [...newExported, ...prev]);
      setStatusText(`Exported ${targets.length} photo(s)`);
    } finally {
      setIsExporting(false);
    }
  };

  const summaryCounts = useMemo(() => {
    let ready = 0;
    let pending = 0;
    let exported = 0;
    for (const row of filteredAndSortedRows) {
      if (row.status === 'Ready') ready += 1;
      else if (row.status === 'Pending') pending += 1;
      else if (row.status === 'Exported') exported += 1;
    }
    return {ready, pending, exported, total: filteredAndSortedRows.length};
  }, [filteredAndSortedRows]);

  if (isMinimized) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-end bg-[#dde3ea] p-4">
        <button
          type="button"
          onClick={() => setIsMinimized(false)}
          className="win-window-shadow flex h-[38px] items-center gap-2.5 bg-white px-4 text-[12.5px] font-medium text-[#1a1a1a] hover:bg-[#eef6fd] transition-colors"
        >
          <AppIcon />
          <span>Evoto Preview Export</span>
        </button>
      </div>
    );
  }

  return (
    <div
      className={`flex min-h-screen items-center justify-center bg-[#dde3ea] ${
        isMaximized ? 'p-0' : 'p-3 sm:p-6'
      }`}
    >
      <main
        className={`win-window-shadow flex flex-col bg-[#f4f4f4] text-[#1a1a1a] ${
          isMaximized
            ? 'h-screen w-screen rounded-none'
            : 'min-h-[540px] w-full max-w-[920px] rounded-[4px]'
        } overflow-hidden`}
      >
        {/* Windows Title Bar */}
        <header className="flex h-[34px] shrink-0 items-center justify-between border-b border-[#d6d6d6] bg-white pl-3 select-none">
          <div className="flex items-center gap-2 min-w-0">
            <AppIcon />
            <h1 className="truncate text-[12.5px] font-medium text-[#1a1a1a]">
              Evoto Preview Export
            </h1>
          </div>

          <div className="flex h-full items-center shrink-0">
            <button
              type="button"
              onClick={() => setIsMinimized(true)}
              aria-label="Minimize window"
              className="flex h-full w-[44px] items-center justify-center text-[#333333] hover:bg-[#e5e5e5] transition-colors"
            >
              <Minus className="h-3.5 w-3.5" strokeWidth={1.6} />
            </button>
            <button
              type="button"
              onClick={() => setIsMaximized((prev) => !prev)}
              aria-label={isMaximized ? 'Restore window' : 'Maximize window'}
              className="flex h-full w-[44px] items-center justify-center text-[#333333] hover:bg-[#e5e5e5] transition-colors"
            >
              {isMaximized ? (
                <Minimize2 className="h-3 w-3" strokeWidth={1.6} />
              ) : (
                <Maximize2 className="h-3 w-3" strokeWidth={1.6} />
              )}
            </button>
          </div>
        </header>

        {/* Window Content Body */}
        <div className="flex flex-1 flex-col gap-3 p-4">
          {/* 1. Locations GroupBox */}
          <LocationsGroupBox
            locations={locations}
            disabled={isBusy}
            onChangeLocation={handleChangeLocation}
            onWorkspaceFolderPicked={handleWorkspaceFolderPicked}
            onExportFolderPicked={handleExportFolderPicked}
            onDatabaseFilePicked={handleDatabaseFilePicked}
          />

          {/* 2. Options Row */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-0.5 pt-0.5">
            <div className="flex items-center gap-2">
              <label
                htmlFor="photos-filter"
                className="text-[12px] text-[#1f1f1f] whitespace-nowrap"
              >
                Photos:
              </label>
              <select
                id="photos-filter"
                value={filterMode}
                disabled={isBusy}
                onChange={(e) => setFilterMode(e.target.value as PhotoFilterMode)}
                className="win-input h-[26px] w-[108px] px-2 text-[12px]"
              >
                <option value="live">live</option>
                <option value="all">all</option>
                <option value="ready">ready</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="wait-for-pending"
                className="text-[12px] text-[#1f1f1f] whitespace-nowrap"
              >
                Wait for pending:
              </label>
              <input
                id="wait-for-pending"
                type="number"
                min={0}
                max={300}
                step={1}
                disabled={isBusy}
                value={waitForPending}
                onChange={(e) => {
                  const val = Number.parseInt(e.target.value, 10);
                  setWaitForPending(Number.isNaN(val) ? 0 : Math.max(0, Math.min(300, val)));
                }}
                className="win-input h-[26px] w-[66px] px-2 text-right font-mono text-[12px] tabular-nums"
              />
              <span className="text-[12px] text-[#1f1f1f] whitespace-nowrap">seconds</span>
            </div>
          </div>

          {/* 3. Action Buttons Row + Right Status */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={handleScanOpenPhotos}
                className="win-btn-primary h-[28px] px-3.5 text-[12px] font-medium whitespace-nowrap shrink-0"
              >
                Scan open photos
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={handleExportReadyPhotos}
                className="win-btn h-[28px] px-3.5 text-[12px] whitespace-nowrap shrink-0"
              >
                Export ready photos
              </button>
              <button
                type="button"
                onClick={() => setIsFolderModalOpen(true)}
                className="win-btn h-[28px] px-3.5 text-[12px] whitespace-nowrap shrink-0"
              >
                Open export folder
              </button>
            </div>

            <div
              role="status"
              aria-live="polite"
              className="text-[12px] font-medium text-[#2c2c2c] tabular-nums whitespace-nowrap"
            >
              {statusText}
            </div>
          </div>

          {/* 4. Data Table (Windows ListView) */}
          <PhotoListView
            rows={filteredAndSortedRows}
            selectedId={selectedId}
            isScanning={isScanning}
            sortColumn={sortColumn}
            sortDirection={sortDirection}
            onSelectRow={setSelectedId}
            onOpenDetail={setDetailRecord}
            onSort={handleSort}
            onScanNow={handleScanOpenPhotos}
          />
        </div>

        {/* Quiet Windows StatusStrip */}
        <footer className="flex h-[26px] shrink-0 items-center justify-between gap-4 border-t border-[#d5d5d5] bg-[#efefef] px-3 text-[11px] text-[#454545] select-none">
          <div className="flex items-center gap-2 min-w-0 truncate tabular-nums">
            <span>{summaryCounts.total} shown</span>
            <span aria-hidden="true">·</span>
            <span>{summaryCounts.ready} ready</span>
            <span aria-hidden="true">·</span>
            <span>{summaryCounts.pending} pending</span>
            <span aria-hidden="true">·</span>
            <span>{summaryCounts.exported} exported</span>
            {selectedRecord && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate font-mono text-[#1f1f1f]">
                  {selectedRecord.photo}
                </span>
              </>
            )}
          </div>

          {isModifiedLocations && (
            <button
              type="button"
              disabled={isBusy}
              onClick={handleResetDefaults}
              className="text-[11px] text-[#0066cc] hover:underline whitespace-nowrap shrink-0 disabled:text-[#888888]"
            >
              Reset defaults
            </button>
          )}
        </footer>
      </main>

      <FolderPreviewModal
        isOpen={isFolderModalOpen}
        folderPath={locations.exportFolder}
        entries={exportedEntries}
        onClose={() => setIsFolderModalOpen(false)}
      />

      <PhotoDetailModal
        record={detailRecord}
        onClose={() => setDetailRecord(null)}
      />
    </div>
  );
}
