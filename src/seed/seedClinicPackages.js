import mongoose from "mongoose";
import { connectDB, disconnectDB } from "../config/db.js";
import { ClinicPackage } from "../models/ClinicPackage.js";
import { ClinicPackagePageSettings } from "../models/ClinicPackagePageSettings.js";

const seedPackages = [
  {
    name: "Clinic Website Package",
    slug: "clinic-website-package",
    shortDescription: "A mobile-first clinic website built to establish trust and generate appointment enquiries.",
    detailedDescription: "A responsive digital home for your clinic, doctors, treatments, and patient enquiries.",
    category: "Website",
    price: 20000,
    currency: "INR",
    pricingType: "fixed",
    billingCycle: "one_time",
    priceSuffix: "One-time build",
    billingLabel: "One-time build",
    features: [
      { text: "Custom responsive clinic website", highlighted: true },
      { text: "Doctor, specialization, and treatment pages" },
      { text: "WhatsApp and appointment enquiry integration" },
      { text: "SEO-ready structure and launch support" },
    ],
    ctaLabel: "Select Clinic Website Package",
    ctaUrl: "/contact?service=Clinic%20Website%20Package",
    displayOrder: 1,
    isActive: true,
    status: "published",
  },
  {
    name: "AI Automation Package",
    slug: "ai-automation-package",
    shortDescription: "Automate enquiry handling, appointment follow-ups, and patient communication workflows.",
    detailedDescription: "Practical patient communication automation configured around your clinic's workflows.",
    category: "Automation",
    price: 20000,
    currency: "INR",
    pricingType: "fixed",
    billingCycle: "one_time",
    priceSuffix: "Setup & Integration",
    billingLabel: "Setup & Integration",
    features: [
      { text: "Automated WhatsApp and web enquiry workflows", highlighted: true },
      { text: "Appointment enquiry capture and routing" },
      { text: "Follow-up and reminder workflows" },
      { text: "Clinic team onboarding" },
    ],
    ctaLabel: "Select AI Automation Package",
    ctaUrl: "/contact?service=AI%20Automation%20Package",
    displayOrder: 2,
    isActive: true,
    status: "published",
  },
  {
    name: "Meta Ads Package",
    slug: "meta-ads-package",
    shortDescription: "Local patient lead-generation campaigns across Facebook and Instagram.",
    detailedDescription: "Campaign setup and ongoing optimization for local clinic enquiries.",
    category: "Advertising",
    price: 5000,
    currency: "INR",
    pricingType: "fixed",
    billingCycle: "monthly",
    priceSuffix: "Per month",
    billingLabel: "Per month",
    additionalNote: "Ad budget charged separately at actuals.",
    features: [
      { text: "Facebook and Instagram campaign setup", highlighted: true },
      { text: "Healthcare-aware ad creative direction" },
      { text: "Lead form and WhatsApp funnel integration" },
      { text: "Campaign optimization and reporting" },
    ],
    ctaLabel: "Select Meta Ads Package",
    ctaUrl: "/contact?service=Meta%20Ads%20Package",
    displayOrder: 3,
    isActive: true,
    status: "published",
  },
];

async function seedClinicPackages() {
  await connectDB();
  await ClinicPackage.createIndexes();
  await ClinicPackagePageSettings.createIndexes();
  for (const item of seedPackages) {
    await ClinicPackage.updateOne(
      { slug: item.slug },
      { $setOnInsert: item },
      { upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );
  }
  await ClinicPackagePageSettings.updateOne(
    { singletonKey: "clinic-packages" },
    { $setOnInsert: { singletonKey: "clinic-packages" } },
    { upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
  console.log("Clinic package seed completed without overwriting existing records.");
}

seedClinicPackages()
  .catch((err) => {
    console.error("Clinic package seed failed:", err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) await disconnectDB();
  });
