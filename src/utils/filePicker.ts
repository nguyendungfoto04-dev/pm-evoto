import type {PhotoRecord} from '../types/evoto';

export interface SelectedFolderResult {
  displayPath: string;
  handle?: FileSystemDirectoryHandle;
  files: File[];
}

export interface SelectedFileResult {
  displayPath: string;
  file?: File;
}

type WindowWithPickers = Window & {
  showDirectoryPicker?: (options?: {mode?: 'read' | 'readwrite'}) => Promise<FileSystemDirectoryHandle>;
  showOpenFilePicker?: (options?: {
    multiple?: boolean;
    types?: Array<{
      description?: string;
      accept: Record<string, string[]>;
    }>;
  }) => Promise<FileSystemFileHandle[]>;
};

const IMAGE_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'tif',
  'tiff',
  'webp',
  'arw',
  'cr2',
  'cr3',
  'nef',
  'dng',
  'raf',
  'bmp',
]);

export function isImageFileName(name: string): boolean {
  const dot = name.lastIndexOf('.');
  if (dot < 0) return false;
  return IMAGE_EXTENSIONS.has(name.slice(dot + 1).toLowerCase());
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatTimestamp(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export async function readImagesFromDirectoryHandle(
  handle: FileSystemDirectoryHandle,
): Promise<File[]> {
  const collected: File[] = [];
  const iterator = (handle as unknown as {
    values: () => AsyncIterable<FileSystemHandle>;
  }).values();

  for await (const entry of iterator) {
    if (entry.kind === 'file' && isImageFileName(entry.name)) {
      try {
        const fileHandle = entry as FileSystemFileHandle;
        const file = await fileHandle.getFile();
        collected.push(file);
      } catch {
        // Ignore unreadable entries
      }
    }
    if (collected.length >= 250) break;
  }

  return collected;
}

export function buildPhotoRecordsFromFiles(files: File[]): PhotoRecord[] {
  const grouped = new Map<string, File[]>();

  for (const file of files) {
    if (!isImageFileName(file.name)) continue;
    const baseName = file.name.replace(/\.[^.]+$/, '');
    const list = grouped.get(baseName) ?? [];
    list.push(file);
    grouped.set(baseName, list);
  }

  const records: PhotoRecord[] = [];
  let index = 0;
  for (const [, group] of grouped) {
    index += 1;
    const primary = group[0];
    const totalBytes = group.reduce((sum, f) => sum + f.size, 0);
    const count = group.length;
    records.push({
      id: `local-${index}-${primary.name}`,
      photo: primary.name,
      status: 'Ready',
      images: count,
      onDisk: count,
      detail: `${count} image(s)`,
      isOpen: true,
      lastModified: formatTimestamp(new Date(primary.lastModified)),
      sizeLabel: formatBytes(totalBytes),
      source: 'local-folder',
    });
  }

  return records;
}

export async function tryPickDirectory(): Promise<
  | {ok: true; result: SelectedFolderResult}
  | {ok: false; reason: 'cancelled' | 'unsupported'}
> {
  const win = window as WindowWithPickers;
  if (typeof win.showDirectoryPicker !== 'function') {
    return {ok: false, reason: 'unsupported'};
  }

  try {
    const handle = await win.showDirectoryPicker({mode: 'read'});
    const files = await readImagesFromDirectoryHandle(handle);
    return {
      ok: true,
      result: {
        displayPath: handle.name,
        handle,
        files,
      },
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return {ok: false, reason: 'cancelled'};
    }
    return {ok: false, reason: 'unsupported'};
  }
}

export async function tryPickDatabaseFile(): Promise<
  | {ok: true; result: SelectedFileResult}
  | {ok: false; reason: 'cancelled' | 'unsupported'}
> {
  const win = window as WindowWithPickers;
  if (typeof win.showOpenFilePicker !== 'function') {
    return {ok: false, reason: 'unsupported'};
  }

  try {
    const [handle] = await win.showOpenFilePicker({
      multiple: false,
      types: [
        {
          description: 'SQLite Database',
          accept: {
            'application/x-sqlite3': ['.db', '.sqlite', '.sqlite3'],
            'application/octet-stream': ['.db', '.sqlite', '.sqlite3'],
          },
        },
      ],
    });
    if (!handle) return {ok: false, reason: 'cancelled'};
    const file = await handle.getFile();
    return {
      ok: true,
      result: {
        displayPath: file.name,
        file,
      },
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return {ok: false, reason: 'cancelled'};
    }
    return {ok: false, reason: 'unsupported'};
  }
}
