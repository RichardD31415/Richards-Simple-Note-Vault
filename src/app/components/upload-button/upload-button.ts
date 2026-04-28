import { Component, inject, output, signal } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { RsnvDocument } from '../../types/vault';
import { Vault } from '../../services/vault/vault';
import { VaultLoader } from '../../services/vault-loader/vault-loader';
import { VaultValidator } from '../../services/vault-validator/vault-validator';

@Component({
  selector: 'rsnv-upload-button',
  imports: [ButtonModule],
  templateUrl: './upload-button.html',
  styleUrl: './upload-button.css',
})
export class UploadButton {
  private readonly vaultLoader = inject(VaultLoader);
  private readonly vaultValidator = inject(VaultValidator);
  private readonly vaultStore = inject(Vault);

  readonly vaultLoaded = output<RsnvDocument>();
  readonly vaultLoadError = output<string>();

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  async openVault(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);

    try {
      const rawVault = await this.vaultLoader.openRsnvVault();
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
