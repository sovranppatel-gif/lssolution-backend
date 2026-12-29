import { getEnv } from "../config/env.js";

/**
 * Notifies Next.js App Router on-demand revalidation endpoint when CMS records change.
 * Never returns ok:true unless Next.js actually confirms { revalidated: true }.
 */
export async function notifyFrontendRevalidation({
  tags = [],
  paths = ["/"],
} = {}) {
  const { NODE_ENV, NEXT_REVALIDATE_URL, REVALIDATE_SECRET } = getEnv();

  if (NODE_ENV === "test") {
    return { ok: false, skipped: true, reason: "test environment" };
  }

  if (!NEXT_REVALIDATE_URL || !REVALIDATE_SECRET) {
    return {
      ok: false,
      skipped: true,
      reason: "NEXT_REVALIDATE_URL or REVALIDATE_SECRET not configured",
    };
  }

  const uniqueTags = Array.from(new Set([...tags, "cms"].filter(Boolean)));
  const uniquePaths = Array.from(new Set([...paths, "/"].filter(Boolean)));

  try {
    const res = await fetch(NEXT_REVALIDATE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-revalidate-secret": REVALIDATE_SECRET,
      },
      body: JSON.stringify({
        tags: uniqueTags,
        paths: uniquePaths,
      }),
      signal: AbortSignal.timeout(4000),
    });

    const data = await res.json().catch(() => null);
    if (!res.ok || data?.revalidated !== true) {
      return {
        ok: false,
        status: res.status,
        reason: data?.message || `Revalidation endpoint returned ${res.status}`,
      };
    }

    return {
      ok: true,
      status: res.status,
      revalidated: true,
      tags: uniqueTags,
      paths: uniquePaths,
    };
  } catch (err) {
    return {
      ok: false,
      reason: err?.message || "Revalidation request failed",
    };
  }
}
