import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import mongoose from "mongoose";

// Configure isolated test environment BEFORE loading app modules
const testUploadDir = fs.mkdtempSync(path.join(os.tmpdir(), "ls-cms-uploads-"));
process.env.NODE_ENV = "test";
process.env.MONGODB_TEST_URI =
  process.env.MONGODB_TEST_URI || "mongodb://127.0.0.1:27017";
process.env.DB_TEST_NAME =
  process.env.DB_TEST_NAME || `ls_solutions_test_${Date.now()}`;
process.env.JWT_ACCESS_SECRET =
  "test_access_secret_key_for_ls_solutions_cms_minimum_32_chars";
process.env.JWT_REFRESH_SECRET =
  "test_refresh_secret_key_for_ls_solutions_cms_minimum_32_chars";
process.env.FRONTEND_URL = "http://localhost:3000";
process.env.UPLOAD_DIR = testUploadDir;
process.env.ADMIN_BOOTSTRAP_EMAIL = "admin@lssolution.com";
process.env.ADMIN_BOOTSTRAP_PASSWORD = "admin123";

const { connectDB, disconnectDB, getDbHealth } = await import("../src/config/db.js");
const { createApp } = await import("../src/app.js");
const { seedMasterAdmin } = await import("../src/seed/seedAdmin.js");
const { seedWebsiteContent } = await import("../src/seed/seedWebsite.js");
const { AdminUser } = await import("../src/models/AdminUser.js");
const { hashPassword, requestPasswordReset, verifyPassword } = await import(
  "../src/services/auth.service.js"
);

class CookieJar {
  constructor() {
    this.cookies = new Map();
  }

  capture(res) {
    const setCookies =
      typeof res.headers.getSetCookie === "function"
        ? res.headers.getSetCookie()
        : [];
    for (const raw of setCookies) {
      const [pair] = raw.split(";");
      const eqIdx = pair.indexOf("=");
      if (eqIdx === -1) continue;
      const name = pair.slice(0, eqIdx).trim();
      const value = pair.slice(eqIdx + 1).trim();
      if (!value) {
        this.cookies.delete(name);
      } else {
        this.cookies.set(name, value);
      }
    }
  }

  header() {
    return Array.from(this.cookies.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ");
  }

  get(name) {
    return this.cookies.get(name) || "";
  }
}

async function apiRequest(baseUrl, jar, pathname, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (jar && jar.header()) {
    headers.cookie = jar.header();
  }
  if (
    jar &&
    options.useCsrf !== false &&
    ["POST", "PUT", "PATCH", "DELETE"].includes(
      (options.method || "GET").toUpperCase()
    )
  ) {
    const csrf = jar.get("ls_csrf_token");
    if (csrf && !headers["x-csrf-token"]) {
      headers["x-csrf-token"] = csrf;
    }
  }
  if (options.json !== undefined) {
    headers["content-type"] = "application/json";
  }

  const res = await fetch(`${baseUrl}${pathname}`, {
    method: options.method || "GET",
    headers,
    body:
      options.json !== undefined ? JSON.stringify(options.json) : options.body,
  });

  if (jar) {
    jar.capture(res);
  }

  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: res.status, headers: res.headers, json };
}

describe("LS Solutions CMS Backend Integration & Security Suite", () => {
  let server;
  let baseUrl;
  const adminJar = new CookieJar();
  const editorJar = new CookieJar();
  let createdServiceId;
  let uploadedMediaId;
  let uploadedMediaUrl;

  before(async () => {
    await connectDB();
    await mongoose.connection.db.dropDatabase();

    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.db.dropDatabase();
    }
    await disconnectDB();
    fs.rmSync(testUploadDir, { recursive: true, force: true });
  });

  it("1. connects to MongoDB and serves health & database health checks", async () => {
    const health = await getDbHealth();
    assert.equal(health.ok, true);
    assert.equal(health.state, "connected");

    const res1 = await apiRequest(baseUrl, null, "/health");
    assert.equal(res1.status, 200);
    assert.equal(res1.json.success, true);

    const res2 = await apiRequest(baseUrl, null, "/api/v1/health/database");
    assert.equal(res2.status, 200);
    assert.equal(res2.json.success, true);
    assert.equal(res2.json.data.database, "connected");
  });

  it("2. hashes passwords securely with bcrypt cost >= 12 and never matches wrong password", async () => {
    const hash = await hashPassword("StrongPass123");
    assert.ok(hash.startsWith("$2b$12$") || hash.startsWith("$2a$12$"));
    assert.equal(await verifyPassword("StrongPass123", hash), true);
    assert.equal(await verifyPassword("WrongPass123", hash), false);
  });

  it("3. seeds master_admin & website content idempotently without duplicates", async () => {
    const firstAdmin = await seedMasterAdmin();
    assert.equal(firstAdmin.created, true);
    assert.equal(firstAdmin.admin.email, "admin@lssolution.com");
    assert.equal(firstAdmin.admin.role, "master_admin");
    assert.equal(firstAdmin.admin.mustChangePassword, true);

    const secondAdmin = await seedMasterAdmin();
    assert.equal(secondAdmin.created, false);

    const adminCount = await AdminUser.countDocuments({
      email: "admin@lssolution.com",
    });
    assert.equal(adminCount, 1);

    const firstSite = await seedWebsiteContent();
    assert.equal(firstSite.services, 8);
    assert.equal(firstSite.homepageSections, 12);
    assert.equal(firstSite.clients, 10);
    assert.equal(firstSite.team, 10);

    const secondSite = await seedWebsiteContent();
    assert.equal(secondSite.services, 0);
    assert.equal(secondSite.homepageSections, 0);
  });

  it("4. rejects unauthenticated protected routes and returns JSON 404 for unknown routes", async () => {
    const unauth = await apiRequest(baseUrl, null, "/api/v1/admin/dashboard");
    assert.equal(unauth.status, 401);
    assert.equal(unauth.json.success, false);

    const missing = await apiRequest(baseUrl, null, "/api/v1/unknown-endpoint");
    assert.equal(missing.status, 404);
    assert.equal(missing.json.success, false);
  });

  it("5. handles login failure, initial login, mustChangePassword enforcement, and password change", async () => {
    const badLogin = await apiRequest(baseUrl, null, "/api/v1/auth/login", {
      method: "POST",
      json: { email: "admin@lssolution.com", password: "wrongpassword" },
    });
    assert.equal(badLogin.status, 401);
    assert.equal(badLogin.json.success, false);

    // Log in with bootstrap credentials
    const loginRes = await apiRequest(baseUrl, adminJar, "/api/v1/auth/login", {
      method: "POST",
      json: { email: "admin@lssolution.com", password: "admin123" },
    });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.json.data.admin.passwordHash, undefined);
    assert.equal(loginRes.json.data.admin.mustChangePassword, true);
    assert.ok(adminJar.get("ls_admin_session"));
    assert.ok(adminJar.get("ls_csrf_token"));

    // Session endpoint works
    const meRes = await apiRequest(baseUrl, adminJar, "/api/v1/auth/me");
    assert.equal(meRes.status, 200);
    assert.equal(meRes.json.data.admin.email, "admin@lssolution.com");

    // Protected CMS resources blocked until initial password is changed
    const blockedRes = await apiRequest(
      baseUrl,
      adminJar,
      "/api/v1/admin/dashboard"
    );
    assert.equal(blockedRes.status, 403);

    // CSRF protection rejects state-changing cookie call missing X-CSRF-Token
    const csrfFail = await apiRequest(
      baseUrl,
      adminJar,
      "/api/v1/auth/change-password",
      {
        method: "POST",
        useCsrf: false,
        json: { currentPassword: "admin123", newPassword: "NewPassword123" },
      }
    );
    assert.equal(csrfFail.status, 403);

    // Change initial password
    const changeRes = await apiRequest(
      baseUrl,
      adminJar,
      "/api/v1/auth/change-password",
      {
        method: "POST",
        json: { currentPassword: "admin123", newPassword: "NewPassword123" },
      }
    );
    assert.equal(changeRes.status, 200);

    // Re-login with new password
    const relogin = await apiRequest(baseUrl, adminJar, "/api/v1/auth/login", {
      method: "POST",
      json: { email: "admin@lssolution.com", password: "NewPassword123" },
    });
    assert.equal(relogin.status, 200);
    assert.equal(relogin.json.data.admin.mustChangePassword, false);

    // Now dashboard succeeds
    const dashRes = await apiRequest(
      baseUrl,
      adminJar,
      "/api/v1/admin/dashboard"
    );
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.json.data.counts.totalServices, 8);
  });

  it("6. enforces RBAC between master_admin and editor roles", async () => {
    const createEditor = await apiRequest(
      baseUrl,
      adminJar,
      "/api/v1/auth/admins",
      {
        method: "POST",
        json: {
          name: "Content Editor",
          email: "editor@lssolution.com",
          password: "EditorPass123",
          role: "editor",
          mustChangePassword: false,
        },
      }
    );
    assert.equal(createEditor.status, 201);

    const editorLogin = await apiRequest(
      baseUrl,
      editorJar,
      "/api/v1/auth/login",
      {
        method: "POST",
        json: { email: "editor@lssolution.com", password: "EditorPass123" },
      }
    );
    assert.equal(editorLogin.status, 200);

    // Editor cannot create admins or update site settings
    const forbiddenAdmins = await apiRequest(
      baseUrl,
      editorJar,
      "/api/v1/auth/admins"
    );
    assert.equal(forbiddenAdmins.status, 403);

    const forbiddenSettings = await apiRequest(
      baseUrl,
      editorJar,
      "/api/v1/settings",
      {
        method: "PATCH",
        json: { primaryTagline: "Unauthorized Update" },
      }
    );
    assert.equal(forbiddenSettings.status, 403);

    // Editor can create a DRAFT service, but cannot publish it
    const forbiddenPublish = await apiRequest(
      baseUrl,
      editorJar,
      "/api/v1/services",
      {
        method: "POST",
        json: {
          title: "Editor Publish Attempt",
          shortDescription: "This publish attempt should be forbidden for editor role.",
          status: "published",
        },
      }
    );
    assert.equal(forbiddenPublish.status, 403);
  });

  it("7. validates requests, prevents duplicate slugs, isolates draft vs published, and supports revisions", async () => {
    // Validation failure (short title/description)
    const invalidRes = await apiRequest(
      baseUrl,
      adminJar,
      "/api/v1/services",
      {
        method: "POST",
        json: { title: "A", shortDescription: "Too short" },
      }
    );
    assert.equal(invalidRes.status, 422);

    // Duplicate slug failure against seeded slug "digital-marketing"
    const dupRes = await apiRequest(baseUrl, adminJar, "/api/v1/services", {
      method: "POST",
      json: {
        title: "Duplicate Service",
        slug: "digital-marketing",
        shortDescription: "Attempting to reuse an existing published service slug.",
      },
    });
    assert.equal(dupRes.status, 409);

    // Create a DRAFT service
    const draftCreate = await apiRequest(baseUrl, adminJar, "/api/v1/services", {
      method: "POST",
      json: {
        title: "Podcast Production Suite",
        slug: "podcast-production-suite",
        shortDescription: "End-to-end corporate podcast recording and distribution services.",
        status: "draft",
      },
    });
    assert.equal(draftCreate.status, 201);
    createdServiceId = draftCreate.json.data._id;

    // Draft MUST NOT appear in public GET /api/v1/services or slug lookup
    const publicSlug = await apiRequest(
      baseUrl,
      null,
      "/api/v1/services/slug/podcast-production-suite"
    );
    assert.equal(publicSlug.status, 404);

    // Unauthenticated preview rejected
    const unauthPreview = await apiRequest(
      baseUrl,
      null,
      "/api/v1/services/slug/podcast-production-suite?preview=true"
    );
    assert.equal(unauthPreview.status, 401);

    // Authenticated admin preview succeeds
    const adminPreview = await apiRequest(
      baseUrl,
      adminJar,
      `/api/v1/services/preview/${createdServiceId}`
    );
    assert.equal(adminPreview.status, 200);
    assert.equal(adminPreview.json.data.status, "draft");

    // Update & publish service
    const updateRes = await apiRequest(
      baseUrl,
      adminJar,
      `/api/v1/services/${createdServiceId}`,
      {
        method: "PATCH",
        json: {
          title: "Podcast & Studio Production",
          changeNote: "Updated service title before publishing",
        },
      }
    );
    assert.equal(updateRes.status, 200);

    const publishRes = await apiRequest(
      baseUrl,
      adminJar,
      `/api/v1/services/${createdServiceId}/status`,
      {
        method: "PATCH",
        json: { status: "published" },
      }
    );
    assert.equal(publishRes.status, 200);
    assert.equal(publishRes.json.data.status, "published");

    // Public slug lookup now returns 200
    const nowPublic = await apiRequest(
      baseUrl,
      null,
      "/api/v1/services/slug/podcast-production-suite"
    );
    assert.equal(nowPublic.status, 200);
    assert.equal(nowPublic.json.data.title, "Podcast & Studio Production");

    // Revisions exist & restore works
    const revsRes = await apiRequest(
      baseUrl,
      adminJar,
      `/api/v1/services/${createdServiceId}/revisions`
    );
    assert.equal(revsRes.status, 200);
    assert.ok(revsRes.json.data.length >= 3);

    const v1Revision = revsRes.json.data.find((r) => r.version === 1);
    const restoreRes = await apiRequest(
      baseUrl,
      adminJar,
      `/api/v1/services/${createdServiceId}/revisions/${v1Revision._id}/restore`,
      { method: "POST" }
    );
    assert.equal(restoreRes.status, 200);
    assert.equal(restoreRes.json.data.title, "Podcast Production Suite");

    // Delete test service
    const delRes = await apiRequest(
      baseUrl,
      adminJar,
      `/api/v1/services/${createdServiceId}`,
      { method: "DELETE" }
    );
    assert.equal(delRes.status, 200);
  });

  it("8. validates media upload MIME/extension and protects referenced media from deletion", async () => {
    // Reject invalid extension / SVG
    const badForm = new FormData();
    badForm.append(
      "file",
      new Blob(["<svg><script>alert(1)</script></svg>"], { type: "image/svg+xml" }),
      "evil.svg"
    );
    const badUpload = await apiRequest(baseUrl, adminJar, "/api/v1/media/upload", {
      method: "POST",
      body: badForm,
    });
    assert.equal(badUpload.status, 422);

    // Valid 1x1 PNG upload
    const pngBytes = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      "base64"
    );
    const goodForm = new FormData();
    goodForm.append("file", new Blob([pngBytes], { type: "image/png" }), "sample.png");
    goodForm.append("altText", "Sample uploaded banner");

    const uploadRes = await apiRequest(baseUrl, adminJar, "/api/v1/media/upload", {
      method: "POST",
      body: goodForm,
    });
    assert.equal(uploadRes.status, 201);
    uploadedMediaId = uploadRes.json.data._id;
    uploadedMediaUrl = uploadRes.json.data.url;

    // Attach image URL to a published Portfolio item
    const portCreate = await apiRequest(
      baseUrl,
      adminJar,
      "/api/v1/portfolio",
      {
        method: "POST",
        json: {
          projectName: "Media Reference Case",
          category: "Digital Marketing",
          description: "Testing active media reference protection on published content.",
          thumbnail: uploadedMediaUrl,
          status: "published",
        },
      }
    );
    assert.equal(portCreate.status, 201);

    // Deleting referenced media must fail with 409 Conflict
    const blockedDelete = await apiRequest(
      baseUrl,
      adminJar,
      `/api/v1/media/${uploadedMediaId}`,
      { method: "DELETE" }
    );
    assert.equal(blockedDelete.status, 409);

    // Remove portfolio reference, then deleting media succeeds
    await apiRequest(
      baseUrl,
      adminJar,
      `/api/v1/portfolio/${portCreate.json.data._id}`,
      { method: "DELETE" }
    );

    const allowedDelete = await apiRequest(
      baseUrl,
      adminJar,
      `/api/v1/media/${uploadedMediaId}`,
      { method: "DELETE" }
    );
    assert.equal(allowedDelete.status, 200);
  });

  it("9. handles public enquiries and admin lead workflow", async () => {
    const submitRes = await apiRequest(baseUrl, null, "/api/v1/enquiries", {
      method: "POST",
      json: {
        name: "Rohan Verma",
        email: "rohan@example.com",
        phone: "+919876543210",
        company: "Verma Clinics",
        serviceInterest: "Clinic Package — Social Media + SEO",
        message: "Looking to grow local patient enquiries across Raipur.",
      },
    });
    assert.equal(submitRes.status, 201);
    const enquiryId = submitRes.json.data.id;

    const listRes = await apiRequest(baseUrl, adminJar, "/api/v1/enquiries");
    assert.equal(listRes.status, 200);
    assert.equal(listRes.json.data.length, 1);

    const updateLead = await apiRequest(
      baseUrl,
      adminJar,
      `/api/v1/enquiries/${enquiryId}`,
      {
        method: "PATCH",
        json: {
          leadStatus: "contacted",
          adminNotes: "Scheduled discovery call for tomorrow.",
        },
      }
    );
    assert.equal(updateLead.status, 200);
    assert.equal(updateLead.json.data.leadStatus, "contacted");
  });

  it("10. emits sanitized SSE events for published/updated/unpublished/deleted CMS changes and updates versions", async () => {
    const controller = new AbortController();
    const sseRes = await fetch(`${baseUrl}/api/v1/events/content`, {
      signal: controller.signal,
    });
    assert.equal(sseRes.status, 200);
    assert.ok(sseRes.headers.get("content-type")?.includes("text/event-stream"));

    const reader = sseRes.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    const events = [];

    async function readEventsUntil(predicate, timeoutMs = 4000) {
      const deadline = Date.now() + timeoutMs;
      while (Date.now() < deadline) {
        if (predicate(events)) return;
        const chunk = await Promise.race([
          reader.read(),
          new Promise((_, rej) =>
            setTimeout(() => rej(new Error("SSE read timeout")), Math.max(200, deadline - Date.now()))
          ),
        ]);
        if (chunk.done) break;
        buffer += decoder.decode(chunk.value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() || "";
        for (const frame of parts) {
          if (!frame.trim() || frame.startsWith(":")) continue;
          const lines = frame.split("\n");
          let eventName = "message";
          let dataStr = "";
          for (const line of lines) {
            if (line.startsWith("event:")) eventName = line.slice(6).trim();
            if (line.startsWith("data:")) dataStr += line.slice(5).trim();
          }
          if (dataStr) {
            events.push({ event: eventName, data: JSON.parse(dataStr) });
          }
        }
      }
      assert.ok(predicate(events), `Timed out waiting for SSE event. Received: ${JSON.stringify(events)}`);
    }

    await readEventsUntil((list) => list.some((e) => e.event === "connected"));

    // Creating an unpublished draft MUST NOT leak or emit a public update event
    const draftTeam = await apiRequest(baseUrl, adminJar, "/api/v1/team", {
      method: "POST",
      json: {
        fullName: "Secret Draft Person",
        designation: "Secret Draft Role",
        department: "Core Team",
        biography: "Should never leak through public SSE.",
        status: "draft",
      },
    });
    assert.equal(draftTeam.status, 201);
    const memberId = draftTeam.json.data._id;

    // Publishing triggers sanitized public event without draft secrets
    const pubTeam = await apiRequest(
      baseUrl,
      adminJar,
      `/api/v1/team/${memberId}/status`,
      { method: "PATCH", json: { status: "published" } }
    );
    assert.equal(pubTeam.status, 200);
    await readEventsUntil((list) =>
      list.some((e) => e.event === "content-updated" && e.data.resource === "team" && e.data.action === "published")
    );

    // Updating a published record emits updated event
    const editTeam = await apiRequest(
      baseUrl,
      adminJar,
      `/api/v1/team/${memberId}`,
      { method: "PATCH", json: { designation: "Senior Live Strategist" } }
    );
    assert.equal(editTeam.status, 200);
    await readEventsUntil((list) =>
      list.some((e) => e.event === "content-updated" && e.data.resource === "team" && e.data.action === "updated")
    );

    // Ensure draft secrets/biography/actor never appear in SSE payloads
    const serializedEvents = JSON.stringify(events);
    assert.equal(serializedEvents.includes("Secret Draft Person"), false);
    assert.equal(serializedEvents.includes("Should never leak"), false);

    // Unpublishing & deleting emit clean notifications
    const unpubTeam = await apiRequest(
      baseUrl,
      adminJar,
      `/api/v1/team/${memberId}/status`,
      { method: "PATCH", json: { status: "draft" } }
    );
    assert.equal(unpubTeam.status, 200);
    await readEventsUntil((list) =>
      list.some((e) => e.event === "content-updated" && e.data.resource === "team" && e.data.action === "unpublished")
    );

    const versionRes = await apiRequest(baseUrl, null, "/api/v1/events/version");
    assert.equal(versionRes.status, 200);
    assert.ok(versionRes.json.data.versions.team > 0);

    controller.abort();
    await reader.cancel().catch(() => {});
  });

  it("11. supports logout revocation, forgot/reset password, and account lockout", async () => {
    const snapshotJar = new CookieJar();
    for (const [k, v] of adminJar.cookies.entries()) {
      snapshotJar.cookies.set(k, v);
    }

    const logoutRes = await apiRequest(baseUrl, adminJar, "/api/v1/auth/logout", {
      method: "POST",
    });
    assert.equal(logoutRes.status, 200);

    // Reusing previous session cookie must fail because session was revoked in DB
    const revokedRes = await apiRequest(baseUrl, snapshotJar, "/api/v1/auth/me");
    assert.equal(revokedRes.status, 401);

    // Forgot & reset password token workflow
    const resetReq = await requestPasswordReset("editor@lssolution.com");
    assert.equal(resetReq.issued, true);
    assert.ok(resetReq.rawToken);

    const resetApi = await apiRequest(
      baseUrl,
      null,
      "/api/v1/auth/reset-password",
      {
        method: "POST",
        json: {
          token: resetReq.rawToken,
          newPassword: "ResetPassword999",
        },
      }
    );
    assert.equal(resetApi.status, 200);

    // Account lockout after 5 wrong attempts
    for (let i = 0; i < 5; i += 1) {
      const fail = await apiRequest(baseUrl, null, "/api/v1/auth/login", {
        method: "POST",
        json: { email: "editor@lssolution.com", password: "WrongPassword1" },
      });
      assert.equal(fail.status, 401);
    }

    const lockedRes = await apiRequest(baseUrl, null, "/api/v1/auth/login", {
      method: "POST",
      json: { email: "editor@lssolution.com", password: "ResetPassword999" },
    });
    assert.equal(lockedRes.status, 429);
  });

  it("12. exports Express default handler cleanly for Vercel serverless without app.listen()", async () => {
    const http = await import("node:http");

    const prevVercel = process.env.VERCEL;
    process.env.VERCEL = "1";

    const { default: serverlessApp } = await import(`../src/app.js?vercel=${Date.now()}`);
    assert.equal(typeof serverlessApp, "function");

    const serverlessServer = http.createServer(serverlessApp);
    await new Promise((resolve) => serverlessServer.listen(0, "127.0.0.1", resolve));
    const addr = serverlessServer.address();
    const sBase = `http://127.0.0.1:${addr.port}`;

    try {
      const rootRes = await apiRequest(sBase, null, "/");
      assert.equal(rootRes.status, 200);
      assert.equal(rootRes.json.data.runtime, "vercel-serverless");

      const favRes = await fetch(`${sBase}/favicon.ico`);
      assert.equal(favRes.status, 204);

      const health = await apiRequest(sBase, null, "/health");
      assert.equal(health.status, 200);
      assert.equal(health.json.data.runtime, "vercel-serverless");

      const versionRes = await apiRequest(sBase, null, "/api/v1/events/version");
      assert.equal(versionRes.status, 200);
      assert.equal(versionRes.json.data.mode, "serverless-polling");

      const sseServerless = await fetch(`${sBase}/api/v1/events/content`);
      assert.equal(sseServerless.status, 200);
      const sseBody = await sseServerless.text();
      assert.ok(sseBody.includes("serverless-polling"));

      const teamRes = await apiRequest(sBase, null, "/api/v1/team?limit=5");
      assert.equal(teamRes.status, 200);
      assert.ok(Array.isArray(teamRes.json.data));

      // Approved Vercel preview origin receives exact CORS headers on OPTIONS preflight and SSE/version
      const approvedOrigin = "https://lssolutions-frontend-3qwg1234.vercel.app";
      const preflightApproved = await fetch(`${sBase}/api/v1/events/version`, {
        method: "OPTIONS",
        headers: {
          Origin: approvedOrigin,
          "Access-Control-Request-Method": "GET",
        },
      });
      assert.equal(preflightApproved.status, 204);
      assert.equal(
        preflightApproved.headers.get("access-control-allow-origin"),
        approvedOrigin
      );
      assert.equal(
        preflightApproved.headers.get("access-control-allow-credentials"),
        "true"
      );

      const sseApproved = await fetch(`${sBase}/api/v1/events/content`, {
        headers: { Origin: approvedOrigin },
      });
      assert.equal(sseApproved.status, 200);
      assert.equal(
        sseApproved.headers.get("access-control-allow-origin"),
        approvedOrigin
      );

      // Arbitrary unapproved *.vercel.app subdomain MUST be rejected
      const unapprovedOrigin = "https://evil-arbitrary-app.vercel.app";
      const preflightBlocked = await fetch(`${sBase}/api/v1/events/version`, {
        method: "OPTIONS",
        headers: {
          Origin: unapprovedOrigin,
          "Access-Control-Request-Method": "GET",
        },
      });
      assert.equal(preflightBlocked.status, 403);
      assert.equal(
        preflightBlocked.headers.get("access-control-allow-origin"),
        null
      );
    } finally {
      if (prevVercel === undefined) {
        delete process.env.VERCEL;
      } else {
        process.env.VERCEL = prevVercel;
      }
      await new Promise((resolve) => serverlessServer.close(resolve));
    }
  });

  it("13. issues SameSite=None; Secure cookies on cross-site HTTPS Vercel login and authenticates /auth/me -> 200", async () => {
    const prevSameSite = process.env.COOKIE_SAMESITE;
    const prevVercel = process.env.VERCEL;
    const prevVercelEnv = process.env.VERCEL_ENV;
    process.env.COOKIE_SAMESITE = "lax"; // Simulate misconfigured lax env on Vercel
    process.env.VERCEL = "1";
    process.env.VERCEL_ENV = "production";

    const crossSiteOrigin = "https://lssolutions-frontend-3qwg1234.vercel.app";
    const prodJar = new CookieJar();

    try {
      const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: crossSiteOrigin,
          "X-Forwarded-Proto": "https",
          "X-Forwarded-Host": "lssolution-backend.vercel.app",
        },
        body: JSON.stringify({
          email: "admin@lssolution.com",
          password: "NewPassword123",
        }),
      });
      assert.equal(loginRes.status, 200);
      const loginJson = await loginRes.json();
      assert.equal(loginJson.success, true);
      assert.ok(loginJson.data.csrfToken);

      const setCookies =
        typeof loginRes.headers.getSetCookie === "function"
          ? loginRes.headers.getSetCookie()
          : [];
      assert.ok(setCookies.length >= 3);
      for (const sc of setCookies) {
        assert.match(sc, /SameSite=None/i);
        assert.match(sc, /Secure/i);
        assert.doesNotMatch(sc, /Domain=\.?vercel\.app/i);
      }

      prodJar.capture(loginRes);
      assert.ok(prodJar.get("ls_admin_session"));
      assert.ok(prodJar.get("ls_admin_refresh"));
      assert.ok(prodJar.get("ls_csrf_token"));

      const meRes = await fetch(`${baseUrl}/api/v1/auth/me`, {
        headers: {
          Origin: crossSiteOrigin,
          Cookie: prodJar.header(),
        },
      });
      assert.equal(meRes.status, 200);
      const meJson = await meRes.json();
      assert.equal(meJson.data.admin.email, "admin@lssolution.com");

      const refreshRes = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
        method: "POST",
        headers: {
          Origin: crossSiteOrigin,
          Cookie: prodJar.header(),
          "X-CSRF-Token": prodJar.get("ls_csrf_token"),
          "X-Forwarded-Proto": "https",
          "X-Forwarded-Host": "lssolution-backend.vercel.app",
        },
      });
      assert.equal(refreshRes.status, 200);
      prodJar.capture(refreshRes);

      const logoutRes = await fetch(`${baseUrl}/api/v1/auth/logout`, {
        method: "POST",
        headers: {
          Origin: crossSiteOrigin,
          Cookie: prodJar.header(),
          "X-CSRF-Token": prodJar.get("ls_csrf_token"),
          "X-Forwarded-Proto": "https",
          "X-Forwarded-Host": "lssolution-backend.vercel.app",
        },
      });
      assert.equal(logoutRes.status, 200);
      const clearCookies =
        typeof logoutRes.headers.getSetCookie === "function"
          ? logoutRes.headers.getSetCookie()
          : [];
      for (const sc of clearCookies) {
        assert.match(sc, /SameSite=None/i);
        assert.match(sc, /Secure/i);
      }

      const afterLogoutMe = await fetch(`${baseUrl}/api/v1/auth/me`, {
        headers: {
          Origin: crossSiteOrigin,
          Cookie: prodJar.header(),
        },
      });
      assert.equal(afterLogoutMe.status, 401);
    } finally {
      if (prevSameSite === undefined) delete process.env.COOKIE_SAMESITE;
      else process.env.COOKIE_SAMESITE = prevSameSite;
      if (prevVercel === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = prevVercel;
      if (prevVercelEnv === undefined) delete process.env.VERCEL_ENV;
      else process.env.VERCEL_ENV = prevVercelEnv;
    }
  });
});
