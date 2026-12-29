export type PhotoFilterMode = 'live' | 'all' | 'ready';

export type PhotoStatus = 'Ready' | 'Pending' | 'Exporting' | 'Exported';

export type SortColumn = 'photo' | 'status' | 'images' | 'onDisk' | 'detail';

export type SortDirection = 'asc' | 'desc';

export interface EvotoLocations {
  workspace: string;
  exportFolder: string;
  database: string;
}

export interface PhotoRecord {
  id: string;
  photo: string;
  status: PhotoStatus;
  images: number;
  onDisk: number;
  detail: string;
  isOpen: boolean;
  lastModified: string;
  sizeLabel: string;
  exportedAt?: string;
  source?: 'workspace-scan' | 'local-folder';
}

export interface ExportedFileEntry {
  name: string;
  sizeLabel: string;
  exportedAt: string;
  sourcePhoto: string;
}

export const DEFAULT_LOCATIONS: EvotoLocations = {
  workspace: 'D:\\Tools\\Evoto_pro Workspace',
  exportFolder: 'D:\\Tools\\Rea-Evoto\\dist\\cache_open_export',
  database: 'C:\\Users\\johnn\\AppData\\Roaming\\Evoto_pro\\db\\EvotoLibraryBase.db',
};
