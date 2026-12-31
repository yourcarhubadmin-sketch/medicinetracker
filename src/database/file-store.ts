/**
 * Persistence boundary for the SQLite database file (§8).
 * The renderer runs the SQLite engine (sql.js) and flushes the database
 * bytes through this interface - Electron persists to the userData folder
 * via IPC; tests use an in-memory store.
 */
export interface FileStore {
  /** Read the database file bytes, or null when it does not exist yet. */
  read(): Promise<Uint8Array | null>;
  write(bytes: Uint8Array): Promise<void>;
}

export class MemoryFileStore implements FileStore {
  private bytes: Uint8Array | null = null;
  private writes = 0;

  async read(): Promise<Uint8Array | null> {
    return this.bytes;
  }

  async write(bytes: Uint8Array): Promise<void> {
    this.bytes = bytes;
    this.writes += 1;
  }

  get writeCount(): number {
    return this.writes;
  }
}

interface ElectronBridge {
  read: () => Promise<Uint8Array | null>;
  write: (bytes: Uint8Array) => Promise<void>;
}

/** The preload bridge exposed by main.js (contextIsolation safe). */
export function getElectronFileStore(): FileStore | null {
  const bridge = (window as unknown as { medicineTrackerDb?: ElectronBridge })
    .medicineTrackerDb;
  if (!bridge) return null;
  return {
    async read() {
      return bridge.read();
    },
    async write(bytes) {
      await bridge.write(bytes);
    },
  };
}
