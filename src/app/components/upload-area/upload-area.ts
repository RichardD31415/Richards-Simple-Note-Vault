import { Component, computed, inject, output, signal } from '@angular/core';
import { RsnvDocument } from '../../types/vault';
import { Vault } from '../../services/vault/vault';
import { VaultLoader } from '../../services/vault-loader/vault-loader';
import { VaultValidator } from '../../services/vault-validator/vault-validator';

@Component({
  selector: 'rsnv-upload-area',
  templateUrl: './upload-area.html',
  styleUrl: './upload-area.css',
})
export class UploadArea {
  private readonly vaultLoader = inject(VaultLoader);
  private readonly vaultValidator = inject(VaultValidator);
  private readonly vaultStore = inject(Vault);

  readonly vaultLoaded = output<RsnvDocument>();
  readonly vaultLoadError = output<string>();

  private readonly dragDepth = signal(0);
  readonly dragActive = computed(() => this.dragDepth() > 0 && !this.loading());

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  onDragEnter(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();

    if (this.loading()) {
      return;
    }

    this.dragDepth.update((value) => value + 1);
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();

    if (this.loading()) {
      return;
    }

    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'copy';
    }
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();

    if (this.loading()) {
      return;
    }

    this.dragDepth.update((value) => Math.max(0, value - 1));
  }

  async onDrop(event: DragEvent): Promise<void> {
    event.preventDefault();
    event.stopPropagation();

    if (this.loading()) {
      return;
    }

    this.dragDepth.set(0);
    this.loading.set(true);
    this.error.set(null);

    try {
      const items = Array.from(event.dataTransfer?.items ?? []);
      const rawVault = await this.vaultLoader.openRsnvVaultFromDrop(items);
      const vault = this.vaultValidator.validateVaultDocument(rawVault);

      this.vaultStore.setDocument(vault);
      this.vaultLoaded.emit(vault);
    } catch (error: unknown) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return;
      }

      const message = error instanceof Error ? error.message : 'Unable to open the vault file.';

      this.error.set(message);
      this.vaultLoadError.emit(message);
    } finally {
      this.loading.set(false);
    }
  }
}
