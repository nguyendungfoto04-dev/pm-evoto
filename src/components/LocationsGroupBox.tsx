import {useRef} from 'react';
import type {EvotoLocations} from '../types/evoto';
import {
  tryPickDatabaseFile,
  tryPickDirectory,
  type SelectedFileResult,
  type SelectedFolderResult,
} from '../utils/filePicker';

interface LocationsGroupBoxProps {
  locations: EvotoLocations;
  disabled: boolean;
  onChangeLocation: (key: keyof EvotoLocations, value: string) => void;
  onWorkspaceFolderPicked: (result: SelectedFolderResult) => void;
  onExportFolderPicked: (result: SelectedFolderResult) => void;
  onDatabaseFilePicked: (result: SelectedFileResult) => void;
}

export function LocationsGroupBox({
  locations,
  disabled,
  onChangeLocation,
  onWorkspaceFolderPicked,
  onExportFolderPicked,
  onDatabaseFilePicked,
}: LocationsGroupBoxProps) {
  const workspaceInputRef = useRef<HTMLInputElement>(null);
  const exportInputRef = useRef<HTMLInputElement>(null);
  const databaseInputRef = useRef<HTMLInputElement>(null);

  const handleBrowseWorkspace = async () => {
    const res = await tryPickDirectory();
    if (res.ok) {
      onWorkspaceFolderPicked(res.result);
    } else if (res.reason === 'unsupported') {
      workspaceInputRef.current?.click();
    }
  };

  const handleBrowseExport = async () => {
    const res = await tryPickDirectory();
    if (res.ok) {
      onExportFolderPicked(res.result);
    } else if (res.reason === 'unsupported') {
      exportInputRef.current?.click();
    }
  };

  const handleBrowseDatabase = async () => {
    const res = await tryPickDatabaseFile();
    if (res.ok) {
      onDatabaseFilePicked(res.result);
    } else if (res.reason === 'unsupported') {
      databaseInputRef.current?.click();
    }
  };

  const handleFallbackDirectoryChange = (
    event: React.ChangeEvent<HTMLInputElement>,
    target: 'workspace' | 'export',
  ) => {
    const fileList = event.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    const firstRelative = (files[0] as File & {webkitRelativePath?: string}).webkitRelativePath || '';
    const folderName = firstRelative.split('/')[0] || 'Selected folder';
    const result: SelectedFolderResult = {
      displayPath: folderName,
      files,
    };

    if (target === 'workspace') {
      onWorkspaceFolderPicked(result);
    } else {
      onExportFolderPicked(result);
    }

    event.target.value = '';
  };

  const handleFallbackFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    onDatabaseFilePicked({displayPath: file.name, file});
    event.target.value = '';
  };

  return (
    <fieldset className="border border-[#d0d0d0] bg-[#f4f4f4] px-4 pb-3.5 pt-2">
      <legend className="px-1.5 text-[12px] font-medium text-[#1a1a1a]">
        Locations
      </legend>

      {/* Hidden fallback inputs for browsers or iframes without File System Access API */}
      <input
        ref={workspaceInputRef}
        type="file"
        className="hidden"
        multiple
        webkitdirectory=""
        onChange={(e) => handleFallbackDirectoryChange(e, 'workspace')}
      />
      <input
        ref={exportInputRef}
        type="file"
        className="hidden"
        multiple
        webkitdirectory=""
        onChange={(e) => handleFallbackDirectoryChange(e, 'export')}
      />
      <input
        ref={databaseInputRef}
        type="file"
        className="hidden"
        accept=".db,.sqlite,.sqlite3"
        onChange={handleFallbackFileChange}
      />

      <div className="grid grid-cols-1 gap-y-2.5 sm:grid-cols-[126px_1fr_84px] sm:items-center sm:gap-x-2.5">
        {/* Evoto workspace */}
        <label
          htmlFor="evoto-workspace"
          className="text-[12px] text-[#1f1f1f] whitespace-nowrap"
        >
          Evoto workspace
        </label>
        <input
          id="evoto-workspace"
          type="text"
          value={locations.workspace}
          disabled={disabled}
          onChange={(e) => onChangeLocation('workspace', e.target.value)}
          spellCheck={false}
          className="win-input h-[26px] w-full min-w-0 px-2 font-mono text-[11.5px]"
        />
        <button
          type="button"
          disabled={disabled}
          onClick={handleBrowseWorkspace}
          className="win-btn h-[26px] px-3 text-[12px] whitespace-nowrap shrink-0"
        >
          Browse...
        </button>

        {/* Export folder */}
        <label
          htmlFor="export-folder"
          className="text-[12px] text-[#1f1f1f] whitespace-nowrap"
        >
          Export folder
        </label>
        <input
          id="export-folder"
          type="text"
          value={locations.exportFolder}
          disabled={disabled}
          onChange={(e) => onChangeLocation('exportFolder', e.target.value)}
          spellCheck={false}
          className="win-input h-[26px] w-full min-w-0 px-2 font-mono text-[11.5px]"
        />
        <button
          type="button"
          disabled={disabled}
          onClick={handleBrowseExport}
          className="win-btn h-[26px] px-3 text-[12px] whitespace-nowrap shrink-0"
        >
          Browse...
        </button>

        {/* Evoto database */}
        <label
          htmlFor="evoto-database"
          className="text-[12px] text-[#1f1f1f] whitespace-nowrap"
        >
          Evoto database
        </label>
        <input
          id="evoto-database"
          type="text"
          value={locations.database}
          disabled={disabled}
          onChange={(e) => onChangeLocation('database', e.target.value)}
          spellCheck={false}
          className="win-input h-[26px] w-full min-w-0 px-2 font-mono text-[11.5px]"
        />
        <button
          type="button"
          disabled={disabled}
          onClick={handleBrowseDatabase}
          className="win-btn h-[26px] px-3 text-[12px] whitespace-nowrap shrink-0"
        >
          Browse...
        </button>
      </div>
    </fieldset>
  );
}
