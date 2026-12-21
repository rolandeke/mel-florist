import { eq } from "drizzle-orm";
import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";
import { schema as s } from "@/db/client";
import { getInstagramFeed, syncInstagram } from "@/features/instagram/service";
import { NOW, installTestDatabase } from "./helpers/db";

const { db } = installTestDatabase();

let jpeg: Buffer;
beforeAll(async () => {
  jpeg = await sharp({
    create: { width: 1080, height: 1350, channels: 3, background: { r: 120, g: 15, b: 43 } },
  })
    .jpeg()
    .toBuffer();
});

interface FakePost {
  id: string;
  media_type: "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM";
  timestamp: string;
  caption?: string;
}

/** A stand-in for graph.instagram.com that records every request. */
function fakeInstagram(posts: FakePost[], opts: { down?: boolean } = {}) {
  const calls: URL[] = [];
  const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
  const fetchImpl = (async (input: string | URL) => {
    const url = new URL(String(input));
    calls.push(url);
    if (opts.down) throw new TypeError("fetch failed");
    if (url.hostname === "cdn.example") return new Response(new Uint8Array(jpeg), { status: 200 });
    const path = url.pathname.replace("/v27.0", "");
    if (path === "/refresh_access_token")
      return json({ access_token: "refreshed-token", token_type: "bearer", expires_in: 5184000 });
    if (path === "/me")
      return json({ data: [{ user_id: "17841400000000001", username: "melsflorist" }] });
    if (path === "/17841400000000001/media")
      return json({ data: posts.map((p) => ({ id: p.id })) });
    const children = path.match(/^\/(\d+)\/children$/);
    if (children) return json({ data: [{ id: `${children[1]}9` }] });
    const id = path.slice(1);
    if (id.endsWith("9") && posts.some((p) => `${p.id}9` === id))
      return json({ media_type: "IMAGE", media_url: `https://cdn.example/${id}.jpg` });
    const p = posts.find((x) => x.id === id);
    if (!p) return new Response("{}", { status: 404 });
    return json({
      id: p.id,
      caption: p.caption,
      media_type: p.media_type,
      permalink: `https://www.instagram.com/p/${p.id}/`,
      timestamp: p.timestamp,
      ...(p.media_type === "IMAGE" ? { media_url: `https://cdn.example/${p.id}.jpg` } : {}),
      ...(p.media_type === "VIDEO"
        ? { thumbnail_url: `https://cdn.example/${p.id}-thumb.jpg` }
        : {}),
    });
  }) as typeof fetch;
  return { fetchImpl, calls };
}

const post = (n: number, type: FakePost["media_type"] = "IMAGE"): FakePost => ({
  id: `1800000000000000${n}`,
  media_type: type,
  timestamp: `2027-01-${String(n).padStart(2, "0")}T10:00:00+0000`,
  caption: `Bouquet number ${n}`,
});

describe("Instagram feed", () => {
  it("shows nothing until Instagram is connected", async () => {
    const { fetchImpl, calls } = fakeInstagram([post(1)]);
    expect(await syncInstagram(db(), { now: NOW, fetchImpl })).toEqual({
      status: "not-configured",
    });
    expect(calls).toHaveLength(0);
    expect((await getInstagramFeed(db())).posts).toEqual([]);
  });

  it("stores the six newest posts with the shop's own copy of each image", async () => {
    const posts = [
      post(3),
      post(9, "VIDEO"),
      post(1),
      post(7, "CAROUSEL_ALBUM"),
      post(5),
      post(8),
      post(2),
      post(6),
    ];
    const { fetchImpl, calls } = fakeInstagram(posts);
    const result = await syncInstagram(db(), { envToken: "first-token", now: NOW, fetchImpl });
    expect(result).toEqual({ status: "synced", kept: 6, added: 6 });

    const feed = await getInstagramFeed(db());
    expect(feed.username).toBe("melsflorist");
    expect(feed.posts.map((p) => p.id.slice(-1))).toEqual(["9", "8", "7", "6", "5", "3"]);
    expect(feed.posts[0]).toMatchObject({
      mediaType: "VIDEO",
      permalink: "https://www.instagram.com/p/18000000000000009/",
    });

    const [row] = await db()
      .select()
      .from(s.instagramPosts)
      .where(eq(s.instagramPosts.id, posts[1]!.id));
    const meta = await sharp(row!.image).metadata();
    expect(meta).toMatchObject({ format: "webp", width: 640, height: 640 });
    // The video's thumbnail and the carousel's first picture were used.
    expect(calls.some((u) => u.pathname.endsWith("-thumb.jpg"))).toBe(true);
    expect(calls.some((u) => u.pathname.endsWith("/children"))).toBe(true);
    // Every Graph call goes to Instagram's documented host.
    expect(
      calls
        .filter((u) => u.hostname !== "cdn.example")
        .every((u) => u.hostname === "graph.instagram.com"),
    ).toBe(true);
  });

  it("drops posts that are no longer among the newest and reuses stored images", async () => {
    const posts = [post(9, "VIDEO"), post(8), post(7, "CAROUSEL_ALBUM"), post(6), post(5), post(4)];
    const { fetchImpl, calls } = fakeInstagram(posts.filter((p) => !p.id.endsWith("8")));
    const result = await syncInstagram(db(), { envToken: "first-token", now: NOW, fetchImpl });
    expect(result).toEqual({ status: "synced", kept: 5, added: 1 });
    const ids = (await getInstagramFeed(db())).posts.map((p) => p.id.slice(-1));
    expect(ids).toEqual(["9", "7", "6", "5", "4"]);
    // Only the one new post's image was downloaded.
    expect(calls.filter((u) => u.hostname === "cdn.example")).toHaveLength(1);
  });

  it("renews the token after a week and keeps using the new one", async () => {
    const later = new Date(NOW.getTime() + 8 * 24 * 60 * 60_000);
    const { fetchImpl, calls } = fakeInstagram([post(4)]);
    await syncInstagram(db(), { envToken: "first-token", now: later, fetchImpl });
    expect(calls[0]!.pathname).toBe("/refresh_access_token");
    expect(
      calls.slice(1).every((u) => u.searchParams.get("access_token") === "refreshed-token"),
    ).toBe(true);
    const [account] = await db().select().from(s.instagramAccount);
    expect(account).toMatchObject({ accessToken: "refreshed-token", tokenRefreshedAt: later });
  });

  it("keeps the posts it has when Instagram cannot be reached", async () => {
    const before = (await getInstagramFeed(db())).posts.length;
    const { fetchImpl } = fakeInstagram([], { down: true });
    const result = await syncInstagram(db(), { envToken: "first-token", now: NOW, fetchImpl });
    expect(result).toEqual({ status: "failed", message: "Instagram could not be reached" });
    expect((await getInstagramFeed(db())).posts).toHaveLength(before);
    const [account] = await db().select().from(s.instagramAccount);
    expect(account!.lastError).toBe("Instagram could not be reached");
  });

  it("switches to a new token set in the environment", async () => {
    const { fetchImpl, calls } = fakeInstagram([post(4)]);
    await syncInstagram(db(), { envToken: "second-token", now: NOW, fetchImpl });
    expect(
      calls.every(
        (u) =>
          u.hostname === "cdn.example" || u.searchParams.get("access_token") === "second-token",
      ),
    ).toBe(true);
  });
});
