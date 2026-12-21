import "server-only";
import { createHash } from "node:crypto";
import { desc, eq, inArray, notInArray } from "drizzle-orm";
import sharp from "sharp";
import { getEnv } from "@/config/env";
import { getDb, schema as s, type Database } from "@/db/client";

/**
 * Shows the shop's most recent Instagram posts on the homepage.
 *
 * Uses Meta's "Instagram API with Instagram Login" (graph.instagram.com) with a long-lived token
 * for the shop's own professional account (permission instagram_business_basic; Standard Access is
 * enough for an account the app owner manages). Instagram's image URLs are temporary, and the site
 * never loads images from another host, so each post's image is copied, re-encoded to WebP and
 * served from /instagram/<id>. Only the latest posts are kept; older or deleted ones are removed.
 * Docs: developers.facebook.com/docs/instagram-platform (read 21 December 2026).
 */

const GRAPH = "https://graph.instagram.com/v27.0";
const ACCOUNT_ID = "main";
/** How many posts the homepage shows, and how many are kept. */
export const INSTAGRAM_POST_COUNT = 6;
/** A feed older than this is refreshed in the background on the next homepage visit. */
export const SYNC_EVERY_MS = 60 * 60_000;
/** Tokens last 60 days from their last refresh; refresh weekly (they must be over 24 hours old). */
const REFRESH_TOKEN_AFTER_MS = 7 * 24 * 60 * 60_000;
const IMAGE_SIZE = 640;
const MEDIA_FIELDS = "id,caption,media_type,media_url,permalink,thumbnail_url,timestamp";

export interface InstagramPost {
  id: string;
  permalink: string;
  caption: string | null;
  mediaType: string;
  postedAt: Date;
}

export interface InstagramFeed {
  username: string | null;
  posts: InstagramPost[];
}

type Fetch = typeof fetch;

interface Media {
  id: string;
  caption?: string;
  media_type?: string;
  media_url?: string;
  permalink?: string;
  thumbnail_url?: string;
  timestamp?: string;
}

class InstagramError extends Error {}

const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

/** The posts to show, newest first. Empty when Instagram is not connected or nothing has synced. */
export async function getInstagramFeed(db?: Database): Promise<InstagramFeed> {
  const conn = db ?? (await getDb());
  const [account] = await conn
    .select({ username: s.instagramAccount.username })
    .from(s.instagramAccount)
    .where(eq(s.instagramAccount.id, ACCOUNT_ID));
  const posts = await conn
    .select({
      id: s.instagramPosts.id,
      permalink: s.instagramPosts.permalink,
      caption: s.instagramPosts.caption,
      mediaType: s.instagramPosts.mediaType,
      postedAt: s.instagramPosts.postedAt,
    })
    .from(s.instagramPosts)
    .orderBy(desc(s.instagramPosts.postedAt))
    .limit(INSTAGRAM_POST_COUNT);
  return { username: account?.username ?? null, posts };
}

export async function readInstagramImage(id: string): Promise<Buffer | null> {
  if (!/^[0-9A-Za-z_]{1,64}$/.test(id)) return null;
  const db = await getDb();
  const [row] = await db
    .select({ image: s.instagramPosts.image })
    .from(s.instagramPosts)
    .where(eq(s.instagramPosts.id, id));
  return row?.image ?? null;
}

let inFlight: Promise<unknown> | undefined;

/** Starts a sync when the feed is stale; never throws and never runs twice at once. */
export async function refreshInstagramIfStale(now = new Date()): Promise<void> {
  if (inFlight || !getEnv().INSTAGRAM_ACCESS_TOKEN) return;
  inFlight = (async () => {
    const db = await getDb();
    const [account] = await db
      .select({ syncedAt: s.instagramAccount.syncedAt })
      .from(s.instagramAccount)
      .where(eq(s.instagramAccount.id, ACCOUNT_ID));
    if (account?.syncedAt && now.getTime() - account.syncedAt.getTime() < SYNC_EVERY_MS) return;
    await syncInstagram(db, { envToken: getEnv().INSTAGRAM_ACCESS_TOKEN, now });
  })()
    .catch((err) => console.warn("[mels] Instagram sync failed:", (err as Error).message))
    .finally(() => {
      inFlight = undefined;
    });
  await inFlight;
}

export type SyncResult =
  | { status: "not-configured" }
  | { status: "synced"; kept: number; added: number }
  | { status: "failed"; message: string };

/**
 * Fetches the latest posts and stores them. On failure the posts already stored stay as they are
 * and the error is recorded (without the token) so the next attempt waits for the usual interval.
 */
export async function syncInstagram(
  db: Database,
  {
    envToken,
    now = new Date(),
    fetchImpl = fetch,
  }: { envToken?: string; now?: Date; fetchImpl?: Fetch },
): Promise<SyncResult> {
  let [account] = await db
    .select()
    .from(s.instagramAccount)
    .where(eq(s.instagramAccount.id, ACCOUNT_ID));

  // A token set (or changed) in the environment replaces the stored one.
  if (envToken && account?.seedTokenHash !== sha256(envToken)) {
    const values = {
      accessToken: envToken,
      seedTokenHash: sha256(envToken),
      tokenRefreshedAt: now,
      lastError: null,
    };
    [account] = await db
      .insert(s.instagramAccount)
      .values({ id: ACCOUNT_ID, ...values })
      .onConflictDoUpdate({ target: s.instagramAccount.id, set: values })
      .returning();
  }
  if (!account?.accessToken) return { status: "not-configured" };
  let token = account.accessToken;

  const get = async <T>(path: string, params: Record<string, string> = {}): Promise<T> => {
    const url = new URL(`${GRAPH}${path}`);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    url.searchParams.set("access_token", token);
    const res = await fetchImpl(url, { cache: "no-store" });
    if (!res.ok) throw new InstagramError(`Instagram answered ${res.status} for ${path}`);
    return (await res.json()) as T;
  };

  try {
    // Keep the 60-day token alive.
    const refreshedAt = account.tokenRefreshedAt?.getTime() ?? 0;
    if (now.getTime() - refreshedAt >= REFRESH_TOKEN_AFTER_MS) {
      const url = new URL("https://graph.instagram.com/refresh_access_token");
      url.searchParams.set("grant_type", "ig_refresh_token");
      url.searchParams.set("access_token", token);
      const res = await fetchImpl(url, { cache: "no-store" });
      if (res.ok) {
        const body = (await res.json()) as { access_token?: string };
        if (body.access_token) {
          token = body.access_token;
          await db
            .update(s.instagramAccount)
            .set({ accessToken: token, tokenRefreshedAt: now })
            .where(eq(s.instagramAccount.id, ACCOUNT_ID));
        }
      }
    }

    // The profile response is documented with a "data" array; accept a plain object too.
    const me = await get<
      { data?: { user_id?: string; username?: string }[] } & {
        user_id?: string;
        id?: string;
        username?: string;
      }
    >("/me", { fields: "user_id,username" });
    const profile = me.data?.[0] ?? me;
    const userId = profile.user_id ?? me.id;
    if (!userId) throw new InstagramError("Instagram did not return the account ID");

    const list = await get<{ data?: { id: string }[] }>(`/${userId}/media`);
    const ids = (list.data ?? []).map((m) => m.id).slice(0, INSTAGRAM_POST_COUNT * 2);
    const media = await Promise.all(
      ids.map((id) => get<Media>(`/${id}`, { fields: MEDIA_FIELDS })),
    );
    const latest = media
      .filter((m) => m.permalink && m.timestamp)
      .sort((a, b) => Date.parse(b.timestamp!) - Date.parse(a.timestamp!))
      .slice(0, INSTAGRAM_POST_COUNT);

    const keepIds = latest.map((m) => m.id);
    const stored = keepIds.length
      ? await db
          .select({ id: s.instagramPosts.id })
          .from(s.instagramPosts)
          .where(inArray(s.instagramPosts.id, keepIds))
      : [];
    const have = new Set(stored.map((r) => r.id));

    let added = 0;
    for (const m of latest) {
      const fields = {
        permalink: m.permalink!,
        caption: m.caption ?? null,
        mediaType: m.media_type ?? "IMAGE",
        postedAt: new Date(m.timestamp!),
      };
      if (have.has(m.id)) {
        await db.update(s.instagramPosts).set(fields).where(eq(s.instagramPosts.id, m.id));
        continue;
      }
      const source = await imageUrlFor(m, get);
      if (!source) continue;
      const res = await fetchImpl(source, { cache: "no-store" });
      if (!res.ok) continue;
      const image = await sharp(Buffer.from(await res.arrayBuffer()))
        .rotate()
        .resize(IMAGE_SIZE, IMAGE_SIZE, { fit: "cover" })
        .webp({ quality: 80 })
        .toBuffer();
      await db.insert(s.instagramPosts).values({ id: m.id, ...fields, image });
      have.add(m.id);
      added++;
    }

    // Keep only what the homepage shows: older posts and ones deleted on Instagram go.
    const kept = keepIds.filter((id) => have.has(id));
    if (kept.length) await db.delete(s.instagramPosts).where(notInArray(s.instagramPosts.id, kept));
    else await db.delete(s.instagramPosts);

    await db
      .update(s.instagramAccount)
      .set({ igUserId: userId, username: profile.username ?? null, syncedAt: now, lastError: null })
      .where(eq(s.instagramAccount.id, ACCOUNT_ID));
    return { status: "synced", kept: kept.length, added };
  } catch (err) {
    const message = err instanceof InstagramError ? err.message : "Instagram could not be reached";
    await db
      .update(s.instagramAccount)
      .set({ syncedAt: now, lastError: message })
      .where(eq(s.instagramAccount.id, ACCOUNT_ID));
    return { status: "failed", message };
  }
}

/** A still image for any post: a video's thumbnail, or a carousel's first picture. */
async function imageUrlFor(
  m: Media,
  get: <T>(path: string, params?: Record<string, string>) => Promise<T>,
): Promise<string | undefined> {
  if (m.media_type === "VIDEO") return m.thumbnail_url ?? undefined;
  if (m.media_url) return m.media_url;
  if (m.media_type === "CAROUSEL_ALBUM") {
    const children = await get<{ data?: { id: string }[] }>(`/${m.id}/children`);
    const first = children.data?.[0];
    if (!first) return undefined;
    const child = await get<Media>(`/${first.id}`, {
      fields: "media_type,media_url,thumbnail_url",
    });
    return child.media_type === "VIDEO" ? child.thumbnail_url : child.media_url;
  }
  return undefined;
}
