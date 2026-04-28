import { TestBed } from '@angular/core/testing';

import { VaultSaver } from './vault-saver';

describe('VaultSaver', () => {
  let service: VaultSaver;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(VaultSaver);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
