export type RsnvDocumentVaultFile = {
  id: string;
  type: 'note';
  isFolder: false;
  isFile: true;
  name: string;
  metadata: {
    tags: string[];
    created: Date;
    modified: Date;
    size: number;
  };
  content: string;
};

export type RsnvDocumentVaultFolder = {
  id: string;
  type: 'folder';
  isFolder: true;
  isFile: false;
  name: string;
  metadata: {
    tags: string[];
    created: Date;
    modified: Date;
    totalNotes: number;
    totalFolders: number;
    size: number;
  };
  children: (RsnvDocumentVaultFolder | RsnvDocumentVaultFile)[];
};

export type RsnvDocumentVault = (RsnvDocumentVaultFolder | RsnvDocumentVaultFile)[];

export type RsnvDocumentSettings = {
  theme: 'system' | 'light' | 'dark';
  sidebarCollapsed: boolean;
};

export type RsnvDocument = {
  title: string;
  format: 'RSNV';
  version: string;
  generator: string;
  created: Date;
  modified: Date;
  checksum: string;
  totalNotes: number;
  totalFolders: number;
  size: number;
  settings: RsnvDocumentSettings;
  vault: RsnvDocumentVault;
};
