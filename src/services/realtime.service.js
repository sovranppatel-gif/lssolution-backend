import crypto from "crypto";
import mongoose from "mongoose";
import { getEnv } from "../config/env.js";
import { ContentSyncState } from "../models/ContentSyncState.js";

/**
 * Hybrid real-time & serverless-safe CMS synchronization service:
 * - Persists per-resource version timestamps in MongoDB Atlas (ContentSyncState)
 *   so all independent Vercel serverless instances share exact freshness state.
 * - Emits SSE events to directly connected clients in persistent Node mode.
 * - Emits ONLY sanitized public metadata (never draft content, IDs, or secrets).
 */
const MAX_SSE_CLIENTS = 500;
const HEARTBEAT_INTERVAL_MS = 25000;

const clients = new Set();
const resourceVersions = {
  homepage: 0,
  company: 0,
  navigation: 0,
  team: 0,
  services: 0,
  clinicPackages: 0,
  expertise: 0,
  portfolio: 0,
  clients: 0,
  testimonials: 0,
  faqs: 0,
  blogs: 0,
  pages: 0,
  seo: 0,
};

function writeSseFrame(res, eventName, payload, id = null) {
  let frame = "";
  if (id) {
    frame += `id: ${id}\n`;
  }
  frame += `event: ${eventName}\n`;
  frame += `data: ${JSON.stringify(payload)}\n\n`;
  res.write(frame);
}

export function getResourceVersions() {
  return { ...resourceVersions };
}

export async function getPersistentResourceVersions() {
  const merged = { ...resourceVersions };
  if (mongoose.connection.readyState === 1) {
    try {
      const doc = await ContentSyncState.findOne({ singletonKey: "versions" })
        .select("versions")
        .lean();
      if (doc?.versions) {
        for (const [key, val] of Object.entries(doc.versions)) {
          if (typeof val === "number") {
            merged[key] = Math.max(merged[key] || 0, val);
          }
        }
      }
    } catch {
      // Fallback to in-memory watermarks if version lookup fails transiently
    }
  }
  return merged;
}

export function getSseClientCount() {
  return clients.size;
}

export async function registerSseClient(req, res) {
  const { IS_VERCEL } = getEnv();
  const versions = await getPersistentResourceVersions();

  if (IS_VERCEL) {
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.write("retry: 12000\n\n");
    writeSseFrame(res, "connected", {
      ok: true,
      mode: "serverless-polling",
      pollIntervalMs: 12000,
      versions,
      serverTime: new Date().toISOString(),
    });
    res.end();
    return;
  }

  if (clients.size >= MAX_SSE_CLIENTS) {
    return res.status(503).json({
      success: false,
      message: "Real-time stream capacity reached. Please retry shortly.",
    });
  }

  req.setTimeout?.(0);
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();

  res.write("retry: 3000\n\n");
  writeSseFrame(res, "connected", {
    ok: true,
    mode: "sse",
    versions,
    serverTime: new Date().toISOString(),
  });

  clients.add(res);

  const heartbeat = setInterval(() => {
    try {
      res.write(": keepalive\n\n");
    } catch {
      cleanup();
    }
  }, HEARTBEAT_INTERVAL_MS);

  let cleaned = false;
  function cleanup() {
    if (cleaned) return;
    cleaned = true;
    clearInterval(heartbeat);
    clients.delete(res);
  }

  req.on("close", cleanup);
  res.on("close", cleanup);
  res.on("error", cleanup);
}

export async function emitContentUpdate({
  resource,
  action = "updated",
  slug = null,
} = {}) {
  if (!resource) return null;

  const nowMs = Date.now();
  const prevMs = resourceVersions[resource] || 0;
  const nextVersion = nowMs > prevMs ? nowMs : prevMs + 1;
  resourceVersions[resource] = nextVersion;

  if (mongoose.connection.readyState === 1) {
    try {
      await ContentSyncState.updateOne(
        { singletonKey: "versions" },
        {
          $setOnInsert: { singletonKey: "versions" },
          $max: { [`versions.${resource}`]: nextVersion },
        },
        { upsert: true }
      );
    } catch (err) {
      console.warn(
        "[realtime] Failed to persist content sync version:",
        err?.message || err
      );
    }
  }

  const payload = {
    eventId: crypto.randomUUID(),
    resource,
    action,
    ...(slug ? { slug: String(slug) } : {}),
    version: nextVersion,
    timestamp: new Date(nowMs).toISOString(),
  };

  for (const res of clients) {
    try {
      writeSseFrame(res, "content-updated", payload, payload.eventId);
    } catch {
      clients.delete(res);
    }
  }

  return payload;
}
