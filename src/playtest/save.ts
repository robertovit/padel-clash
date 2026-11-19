/**
 * Getting playtest data out of the game, wherever it runs.
 *
 * - Published as a claude.ai artifact: the owner's own sessions write the
 *   report to the artifact's store (`db`, read back by Claude); everyone else
 *   saves a file through the viewer (`downloads`, with a confirmation).
 * - Run locally (`npm run dev` / `preview`): a plain browser download.
 *
 * `window.claude` exists only inside the claude.ai viewer; capabilities may
 * resolve to null (not granted, signed out, outside viewer) – then we fall back.
 */
type Use = (name: string) => Promise<unknown>;

async function capability<T>(name: string): Promise<T | null> {
  const use = (typeof window !== "undefined" ? (window as unknown as { claude?: { use?: Use } }).claude?.use : undefined) ?? null;
  if (!use) return null;
  try {
    return ((await use(name)) as T | null) ?? null;
  } catch {
    return null;
  }
}

interface Downloads {
  save: (r: { filename: string; data: string }) => Promise<{ status: string }>;
}
interface DocRef {
  set: (data: Record<string, unknown>) => Promise<void>;
}
interface Db {
  doc: (path: string) => DocRef;
}
interface User {
  id: () => Promise<string | null>;
}

export type SaveOutcome = "stored" | "saved" | "declined" | "failed";

/** Offer a JSON file to the player: the viewer's save dialog in an artifact, a browser download elsewhere. */
export async function saveFile(filename: string, data: string): Promise<SaveOutcome> {
  const downloads = await capability<Downloads>("downloads");
  if (downloads) {
    try {
      await downloads.save({ filename, data });
      return "saved";
    } catch (e) {
      return (e as { code?: string }).code === "declined" ? "declined" : "failed";
    }
  }
  if (typeof document === "undefined") return "failed";
  const url = URL.createObjectURL(new Blob([data], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
  return "saved";
}

/**
 * Send a playtest report: into the artifact's store when this viewer may write
 * it (`playtests/<viewer>/runs/<id>`), otherwise as a file.
 */
export async function sendReport(id: string, report: Record<string, unknown>): Promise<SaveOutcome> {
  const [db, user] = await Promise.all([capability<Db>("db"), capability<User>("user")]);
  const viewer = user ? await user.id().catch(() => null) : null;
  if (db && viewer) {
    try {
      await db.doc(`playtests/${viewer}/runs/${id}`).set(report);
      return "stored";
    } catch {
      // Not allowed to write here (e.g. a visitor by link): fall back to a file.
    }
  }
  return saveFile(`padel-clash-playtest-${id}.json`, JSON.stringify(report, null, 2));
}
