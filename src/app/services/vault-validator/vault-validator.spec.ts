import { TestBed } from '@angular/core/testing';

import { VaultValidator } from './vault-validator';

describe('VaultValidator', () => {
  let service: VaultValidator;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(VaultValidator);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
