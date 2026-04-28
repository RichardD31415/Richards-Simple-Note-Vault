import { ComponentFixture, TestBed } from '@angular/core/testing';

import { UploadArea } from './upload-area';

describe('UploadArea', () => {
  let component: UploadArea;
  let fixture: ComponentFixture<UploadArea>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UploadArea],
    }).compileComponents();

    fixture = TestBed.createComponent(UploadArea);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
