import { Injectable, computed, signal, Signal } from '@angular/core';
import { RsnvDocument, RsnvDocumentSettings, RsnvDocumentVault } from '../../types/vault';

@Injectable({
  providedIn: 'root',
})
export class Vault {
  private readonly _title = signal<RsnvDocument['title']>('New Vault');
  private readonly _format = signal<RsnvDocument['format']>('RSNV');
  private readonly _version = signal<RsnvDocument['version']>('0.0.1');
  private readonly _generator = signal<RsnvDocument['generator']>("Richard's Simple Note Vault");
  private readonly _created = signal<RsnvDocument['created']>(new Date());
  private readonly _modified = signal<RsnvDocument['modified']>(new Date());
  private readonly _checksum = signal<RsnvDocument['checksum']>('');
  private readonly _theme = signal<RsnvDocumentSettings['theme']>('system');
  private readonly _sidebarCollapsed = signal<RsnvDocumentSettings['sidebarCollapsed']>(false);
  private readonly _sourceHandle = signal<FileSystemFileHandle | null>(null);
  private readonly _isNew = signal(true);

  private readonly _settings: Signal<RsnvDocumentSettings> = computed(() => {
    return {
      theme: this._theme(),
      sidebarCollapsed: this._sidebarCollapsed(),
    };
  });
  private readonly _totalNotes = computed(() => {
    return this.countNotes(this._vault());
  });

  private readonly _totalFolders = computed(() => {
    return this.countFolders(this._vault());
  });

  private readonly _size = computed(() => {
    return this.resolveDocumentSize(this.createDocumentSnapshot(0));
  });

  private readonly _vault = signal<RsnvDocumentVault>([]);

  // Readonly signals for external consumers
  readonly title = this._title.asReadonly();
  readonly format = this._format.asReadonly();
  readonly version = this._version.asReadonly();
  readonly generator = this._generator.asReadonly();
  readonly created = this._created.asReadonly();
  readonly modified = this._modified.asReadonly();
  readonly checksum = this._checksum.asReadonly();
  readonly totalNotes = this._totalNotes;
  readonly totalFolders = this._totalFolders;
  readonly size = this._size;
  readonly theme = this._theme.asReadonly();
  readonly sidebarCollapsed = this._sidebarCollapsed.asReadonly();
  readonly settings = this._settings;
  readonly vault = this._vault.asReadonly();
  readonly sourceHandle = this._sourceHandle.asReadonly();
  readonly isNew = this._isNew.asReadonly();

  /**
   * Sets the entire vault document into the store and updates every signal
   * so the service stays in sync with the loaded document.
   */
  setDocument(
    document: RsnvDocument,
    state?: {
      sourceHandle?: FileSystemFileHandle | null;
      isNew?: boolean;
    },
  ): void {
    this._title.set(document.title);
    this._format.set(document.format);
    this._version.set(document.version);
    this._generator.set(document.generator);
    this._created.set(document.created);
    this._modified.set(document.modified);
    this._checksum.set(document.checksum);
    this._theme.set(document.settings.theme);
    this._sidebarCollapsed.set(document.settings.sidebarCollapsed);
    this._vault.set(document.vault);

    if (state?.sourceHandle !== undefined) {
      this._sourceHandle.set(state.sourceHandle);
    }

    if (state?.isNew !== undefined) {
      this._isNew.set(state.isNew);
    }
  }

  setTitle(value: RsnvDocument['title']): void {
    this._title.set(value);
  }

  setFormat(value: RsnvDocument['format']): void {
    this._format.set(value);
  }

  setVersion(value: RsnvDocument['version']): void {
    this._version.set(value);
  }

  setGenerator(value: RsnvDocument['generator']): void {
    this._generator.set(value);
  }

  setCreated(value: RsnvDocument['created']): void {
    this._created.set(value);
  }

  setModified(value: RsnvDocument['modified']): void {
    this._modified.set(value);
  }

  setChecksum(value: RsnvDocument['checksum']): void {
    this._checksum.set(value);
  }

  setTheme(value: RsnvDocumentSettings['theme']): void {
    this._theme.set(value);
  }

  setSidebarCollapsed(value: RsnvDocumentSettings['sidebarCollapsed']): void {
    this._sidebarCollapsed.set(value);
  }

  setVault(value: RsnvDocumentVault): void {
    this._vault.set(value);
  }

  private countNotes(items: RsnvDocumentVault): number {
    return items.reduce((total, item) => {
      if (item.type === 'note') {
        return total + 1;
      }

      return total + this.countNotes(item.children);
    }, 0);
  }

  private countFolders(items: RsnvDocumentVault): number {
    return items.reduce((total, item) => {
      if (item.type === 'folder') {
        return total + 1 + this.countFolders(item.children);
      }

      return total;
    }, 0);
  }

  private createDocumentSnapshot(size: number): RsnvDocument {
    return {
      title: this._title(),
      format: this._format(),
      version: this._version(),
      generator: this._generator(),
      created: this._created(),
      modified: this._modified(),
      checksum: this._checksum(),
      totalNotes: this._totalNotes(),
      totalFolders: this._totalFolders(),
      size,
      settings: this._settings(),
      vault: this._vault(),
    };
  }

  private resolveDocumentSize(document: RsnvDocument): number {
    let candidate = document;
    let previousSize = -1;

    // The document includes its own `size` field, so the serialized length
    // can change when the digit count of `size` changes. We iterate until
    // the value stabilizes.
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const currentSize = this.getSerializedByteLength(candidate);

      if (currentSize === previousSize) {
        return currentSize;
      }

      previousSize = currentSize;
      candidate = {
        ...candidate,
        size: currentSize,
      };
    }

    return this.getSerializedByteLength(candidate);
  }

  private getSerializedByteLength(document: RsnvDocument): number {
    return new TextEncoder().encode(JSON.stringify(document)).length;
  }

  markVaultAsNew(): void {
    this._sourceHandle.set(null);
    this._isNew.set(true);
  }

  markVaultAsOpened(handle: FileSystemFileHandle): void {
    this._sourceHandle.set(handle);
    this._isNew.set(false);
  }

  toDocument(): RsnvDocument {
    return {
      format: this._format(),
      version: this._version(),
      generator: this._generator(),
      created: this._created(),
      modified: this._modified(),
      checksum: this._checksum(),
      title: this._title(),
      totalNotes: this._totalNotes(),
      totalFolders: this._totalFolders(),
      size: this._size(),
      settings: this._settings(),
      vault: this._vault(),
    };
  }
}
