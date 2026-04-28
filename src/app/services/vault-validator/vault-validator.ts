import { Injectable } from '@angular/core';
import { RsnvDocument } from '../../types/vault';

@Injectable({
  providedIn: 'root',
})
export class VaultValidator {
  validateVaultDocument(document: unknown): RsnvDocument {
    if (!this.isRecord(document)) {
      throw new Error('Vault file must contain a JSON object at the root.');
    }

    if (document['format'] !== 'RSNV') {
      throw new Error('Vault file is not a valid RSNV document.');
    }

    return document as RsnvDocument;
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }
}
