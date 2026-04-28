import { TestBed } from '@angular/core/testing';

import { VaultLoader } from './vault-loader';

describe('VaultLoaderService', () => {
  let service: VaultLoader;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(VaultLoader);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
