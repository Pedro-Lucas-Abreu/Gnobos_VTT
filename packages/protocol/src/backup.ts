// Table backup. Master only: the file holds every secret of the table.
export const BACKUP_GET = "backup:get", BACKUP_PUT = "backup:put", BACKUP_PART = "backup:part", BACKUP_DONE = "backup:done";
/** Files travel in pieces, well under the transport limit. */
export const BACKUP_CHUNK = 1_000_000, MAX_BACKUP_PARTS = 200;
export type BackupPart = Readonly<{ index: number; total: number; part: string }>;
