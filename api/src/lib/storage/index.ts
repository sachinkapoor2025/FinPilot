/** File storage behind an interface so an S3 implementation can be added later. */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";

export interface FileStorage {
  put(key: string, data: Uint8Array): Promise<void>;
  get(key: string): Promise<Uint8Array>;
}

export class LocalFileStorage implements FileStorage {
  constructor(private readonly root: string) {}

  private path(key: string) {
    const full = resolve(this.root, key);
    if (!full.startsWith(resolve(this.root) + sep)) throw new Error("Invalid storage key");
    return full;
  }

  async put(key: string, data: Uint8Array) {
    const path = this.path(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, data, { flag: "wx" });
  }

  get(key: string) {
    return readFile(this.path(key));
  }
}

/** Returns null on Lambda: its disk is temporary, so uploads there would be lost. */
export function getFileStorage(): FileStorage | null {
  if (process.env.AWS_LAMBDA_FUNCTION_NAME) return null;
  return new LocalFileStorage(process.env.EVIDENCE_DIR || join(process.cwd(), ".data/evidence"));
}
