import { Injectable } from '@angular/core';
import { RsnvDocument } from '../../types/vault';

type SaveFilePickerOptions = {
  suggestedName?: string;
  excludeAcceptAllOption?: boolean;
  types?: Array<{
    description?: string;
    accept: Record<string, string[]>;
  }>;
};

declare global {
  interface Window {
    showSaveFilePicker?: (options?: SaveFilePickerOptions) => Promise<FileSystemFileHandle>;
  }
}

type WritableFileHandle = FileSystemFileHandle & {
  queryPermission?: (options: { mode: 'readwrite' }) => Promise<PermissionState>;
  requestPermission?: (options: { mode: 'readwrite' }) => Promise<PermissionState>;
};

export type VaultSaveState = {
  isNew: boolean;
  sourceHandle: FileSystemFileHandle | null;
};

@Injectable({
  providedIn: 'root',
})
export class VaultSaver {
  private readonly suggestedNameCounters = new Map<string, number>();

  async save(document: RsnvDocument, state: VaultSaveState): Promise<void> {
    if (state.isNew) {
      throw new Error('This vault has not been saved before. Use saveAsNew() instead.');
    }

    if (state.sourceHandle === null) {
      throw new Error(
        'No writable file is associated with the current vault. Use saveAsNew() first.',
      );
    }

    await this.ensureWritePermission(state.sourceHandle);
    await this.writeDocument(state.sourceHandle, document);
  }

  async saveAsNew(document: RsnvDocument): Promise<FileSystemFileHandle> {
    if (typeof window === 'undefined' || typeof window.showSaveFilePicker !== 'function') {
      throw new Error('File System Access API is not supported in this browser.');
    }

    const handle = await window.showSaveFilePicker({
      suggestedName: this.buildSuggestedFileName(document.title),
      excludeAcceptAllOption: true,
      types: [
        {
          description: 'Simple Note Vault',
          accept: {
            'application/json': ['.rsnv'],
          },
        },
      ],
    });

    await this.writeDocument(handle, document);

    return handle;
  }

  private async writeDocument(handle: FileSystemFileHandle, document: RsnvDocument): Promise<void> {
    const writable = await handle.createWritable();

    try {
      await writable.write(JSON.stringify(document));
    } finally {
      await writable.close();
    }
  }

  private async ensureWritePermission(handle: FileSystemFileHandle): Promise<void> {
    const writableHandle = handle as WritableFileHandle;

    if (typeof writableHandle.queryPermission === 'function') {
      const currentPermission = await writableHandle.queryPermission({
        mode: 'readwrite',
      });

      if (currentPermission === 'granted') {
        return;
      }
    }

    if (typeof writableHandle.requestPermission === 'function') {
      const requestedPermission = await writableHandle.requestPermission({
        mode: 'readwrite',
      });

      if (requestedPermission === 'granted') {
        return;
      }
    }

    throw new Error('Permission to save the current vault was denied.');
  }

  private buildSuggestedFileName(title: string): string {
    const baseName = this.sanitizeFileName(title) || 'untitled';
    const count = this.suggestedNameCounters.get(baseName) ?? 0;

    this.suggestedNameCounters.set(baseName, count + 1);

    return count === 0 ? `${baseName}.rsnv` : `${baseName}(${count}).rsnv`;
  }

  private sanitizeFileName(value: string): string {
    const withoutExtension = value.trim().replace(/\.rsnv$/i, '');

    return withoutExtension
      .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '')
      .replace(/\s+/g, ' ')
      .replace(/[. ]+$/g, '')
      .trim();
  }
}
