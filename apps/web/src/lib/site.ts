import fs from "node:fs";
import path from "node:path";

const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (vercelHost ? `https://${vercelHost}` : "http://localhost:3000")
).replace(/\/+$/, "");

export const contactEmail = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || null;

const localApkPath = path.join(process.cwd(), "public", "shifora", "shifora.apk");
const localApkUrl = "/shifora/shifora.apk";

function formatSize(bytes: number) {
  const mb = bytes / (1024 * 1024);
  return mb >= 100 ? `${Math.round(mb)} MB` : `${mb.toFixed(1)} MB`;
}

function isPublicHttps(url: string) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && !["localhost", "127.0.0.1"].includes(parsed.hostname);
  } catch {
    return false;
  }
}

export type ApkInfo = {
  url: string | null;
  qrTarget: string | null;
  size: string | null;
  version: string;
};

const defaultApkUrl =
  "https://expo.dev/accounts/itsme.shaharyar/projects/shifora/builds/498be4eb-b09a-47a3-8e3c-c8b06a60134d";

export function getApkInfo(): ApkInfo {
  const override = process.env.NEXT_PUBLIC_APK_URL?.trim() || defaultApkUrl;
  const version = process.env.NEXT_PUBLIC_APK_VERSION?.trim() || "0.1.0";
  const hasLocalFile = fs.existsSync(localApkPath);

  if (override) {
    const absolute = /^https?:\/\//i.test(override) ? override : `${siteUrl}${override.startsWith("/") ? "" : "/"}${override}`;
    return {
      url: override,
      qrTarget: isPublicHttps(absolute) ? absolute : null,
      size: null,
      version,
    };
  }

  if (hasLocalFile) {
    const absolute = `${siteUrl}${localApkUrl}`;
    return {
      url: localApkUrl,
      qrTarget: isPublicHttps(absolute) ? absolute : null,
      size: formatSize(fs.statSync(localApkPath).size),
      version,
    };
  }

  return { url: null, qrTarget: null, size: null, version };
}
