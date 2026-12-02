import 'server-only';
import { eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { messengerHandoffs } from '@/db/schema';

/** How long the bot stays quiet after a person asks for a human, or after the owner replies by hand. */
export const PAUSE_MS = 24 * 60 * 60 * 1000;

// Without a database (local test mode) pauses live in memory.
const memory = new Map<string, number>();

export async function isPaused(psid: string, now = Date.now()): Promise<boolean> {
  const db = getDb();
  if (!db) return (memory.get(psid) ?? 0) > now;
  try {
    const [row] = await db
      .select({ until: messengerHandoffs.pausedUntil })
      .from(messengerHandoffs)
      .where(eq(messengerHandoffs.psid, psid));
    return Boolean(row && row.until.getTime() > now);
  } catch (err) {
    console.error('[messenger] handoff read failed:', err);
    return false;
  }
}

/** Pauses the bot for this person (or extends the pause). */
export async function pause(psid: string, now = Date.now()): Promise<void> {
  const until = new Date(now + PAUSE_MS);
  const db = getDb();
  if (!db) {
    memory.set(psid, until.getTime());
    return;
  }
  try {
    await db
      .insert(messengerHandoffs)
      .values({ psid, pausedUntil: until })
      .onConflictDoUpdate({
        target: messengerHandoffs.psid,
        set: { pausedUntil: until, updatedAt: new Date() },
      });
  } catch (err) {
    console.error('[messenger] handoff save failed:', err);
  }
}

export async function resume(psid: string): Promise<void> {
  const db = getDb();
  if (!db) {
    memory.delete(psid);
    return;
  }
  try {
    await db.delete(messengerHandoffs).where(eq(messengerHandoffs.psid, psid));
  } catch (err) {
    console.error('[messenger] handoff clear failed:', err);
  }
}
