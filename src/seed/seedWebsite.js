import path from "path";
import { fileURLToPath } from "url";
import { connectDB, disconnectDB } from "../config/db.js";
import { validateEnv } from "../config/env.js";
import { SiteSettings } from "../models/SiteSettings.js";
import { HomepageSection } from "../models/HomepageSection.js";
import { Service } from "../models/Service.js";
import { Expertise } from "../models/Expertise.js";
import { Portfolio } from "../models/Portfolio.js";
import { TeamMember } from "../models/TeamMember.js";
import { Client } from "../models/Client.js";
import { FAQ } from "../models/FAQ.js";
import { Page } from "../models/Page.js";
import { Navigation } from "../models/Navigation.js";
import { SEO } from "../models/SEO.js";
import {
  VERIFIED_CLIENTS,
  VERIFIED_EXPERTISE,
  VERIFIED_FAQS,
  VERIFIED_HOMEPAGE_SECTIONS,
  VERIFIED_NAVIGATION,
  VERIFIED_PAGES,
  VERIFIED_PORTFOLIO,
  VERIFIED_SEO,
  VERIFIED_SERVICES,
  VERIFIED_SITE_SETTINGS,
  VERIFIED_TEAM,
} from "./websiteData.js";

async function upsertByKey(Model, keyFilter, payload) {
  const result = await Model.updateOne(
    keyFilter,
    { $setOnInsert: payload },
    { upsert: true }
  );
  return result.upsertedCount > 0;
}

export async function seedWebsiteContent() {
  const summary = {};

  const settingsInserted = await upsertByKey(
    SiteSettings,
    { singletonKey: "default" },
    VERIFIED_SITE_SETTINGS
  );
  summary.siteSettings = settingsInserted ? 1 : 0;

  let count = 0;
  for (const section of VERIFIED_HOMEPAGE_SECTIONS) {
    if (await upsertByKey(HomepageSection, { sectionKey: section.sectionKey }, section)) {
      count += 1;
    }
  }
  summary.homepageSections = count;

  count = 0;
  for (const service of VERIFIED_SERVICES) {
    if (await upsertByKey(Service, { slug: service.slug }, service)) {
      count += 1;
    }
  }
  summary.services = count;

  const serviceDocs = await Service.find({}).select("_id slug").lean();
  const serviceIdBySlug = new Map(serviceDocs.map((s) => [s.slug, s._id]));

  count = 0;
  for (const item of VERIFIED_EXPERTISE) {
    const linkedService = serviceIdBySlug.get(item.linkedServiceSlug) || null;
    if (
      await upsertByKey(Expertise, { slug: item.slug }, { ...item, linkedService })
    ) {
      count += 1;
    }
  }
  summary.expertise = count;

  count = 0;
  for (const item of VERIFIED_PORTFOLIO) {
    if (await upsertByKey(Portfolio, { slug: item.slug }, item)) {
      count += 1;
    }
  }
  summary.portfolio = count;

  count = 0;
  for (const member of VERIFIED_TEAM) {
    if (await upsertByKey(TeamMember, { slug: member.slug }, member)) {
      count += 1;
    }
  }
  summary.team = count;

  count = 0;
  for (const client of VERIFIED_CLIENTS) {
    if (await upsertByKey(Client, { slug: client.slug }, client)) {
      count += 1;
    }
  }
  summary.clients = count;

  count = 0;
  for (const faq of VERIFIED_FAQS) {
    if (await upsertByKey(FAQ, { question: faq.question }, faq)) {
      count += 1;
    }
  }
  summary.faqs = count;

  count = 0;
  for (const page of VERIFIED_PAGES) {
    if (await upsertByKey(Page, { slug: page.slug }, page)) {
      count += 1;
    }
  }
  summary.pages = count;

  count = 0;
  for (const nav of VERIFIED_NAVIGATION) {
    if (
      await upsertByKey(Navigation, { label: nav.label, location: nav.location }, nav)
    ) {
      count += 1;
    }
  }
  summary.navigation = count;

  count = 0;
  for (const seo of VERIFIED_SEO) {
    if (await upsertByKey(SEO, { routePath: seo.routePath }, seo)) {
      count += 1;
    }
  }
  summary.seo = count;

  return summary;
}

const isDirectExecution =
  process.argv[1] &&
  path.resolve(fileURLToPath(import.meta.url)).toLowerCase() ===
    path.resolve(process.argv[1]).toLowerCase();

if (isDirectExecution) {
  (async () => {
    try {
      validateEnv({ requireDatabase: true, requireSecrets: false });
      await connectDB();
      const summary = await seedWebsiteContent();
      console.log("[seed:website] Idempotent website seed completed (new records inserted):", summary);
      await disconnectDB();
      process.exit(0);
    } catch (err) {
      console.error("[seed:website] Failed:", err.message);
      await disconnectDB();
      process.exit(1);
    }
  })();
}
