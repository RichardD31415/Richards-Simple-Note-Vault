import { Injectable } from '@angular/core';

type OpenFilePickerOptions = {
  multiple?: boolean;
  excludeAcceptAllOption?: boolean;
  types?: Array<{
    description?: string;
    accept: Record<string, string[]>;
  }>;
};

declare global {
  interface Window {
    showOpenFilePicker?: (options?: OpenFilePickerOptions) => Promise<FileSystemFileHandle[]>;
  }

  interface DataTransferItem {
    getAsFileSystemHandle?: () => Promise<FileSystemHandle | null>;
  }
}

@Injectable({
  providedIn: 'root',
})
export class VaultLoader {
  async openRsnvVault(): Promise<unknown> {
    if (typeof window === 'undefined' || typeof window.showOpenFilePicker !== 'function') {
      throw new Error('File System Access API is not supported in this browser.');
    }

    const picker = window.showOpenFilePicker;

    const [handle] = await picker({
      multiple: false,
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

    return this.readVaultFromHandle(handle);
  }

  async openRsnvVaultFromDrop(items: readonly DataTransferItem[]): Promise<unknown> {
    const handle = await this.extractFileHandleFromDropItems(items);
    return this.readVaultFromHandle(handle);
  }

  private async readVaultFromHandle(handle: FileSystemFileHandle): Promise<unknown> {
    const file = await handle.getFile();
    const text = await file.text();

    return JSON.parse(text) as unknown;
  }

  private async extractFileHandleFromDropItems(
    items: readonly DataTransferItem[],
  ): Promise<FileSystemFileHandle> {
    const fileItems = items.filter((item) => item.kind === 'file');

    if (fileItems.length === 0) {
      throw new Error('No file was dropped.');
    }

    for (const item of fileItems) {
      if (typeof item.getAsFileSystemHandle !== 'function') {
        continue;
      }

      const handle = await item.getAsFileSystemHandle();

      if (this.isFileSystemFileHandle(handle)) {
        return handle;
      }
    }

    throw new Error('Please drop a single .rsnv file.');
  }

  private isFileSystemFileHandle(handle: FileSystemHandle | null): handle is FileSystemFileHandle {
    return handle !== null && handle.kind === 'file';
  }
}
