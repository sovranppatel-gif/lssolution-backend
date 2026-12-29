import fs from "fs";
import path from "path";
import crypto from "crypto";
import multer from "multer";
import { getEnv } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";

const ALLOWED_MEDIA = {
  "image/jpeg": { extensions: [".jpg", ".jpeg"], mediaType: "image" },
  "image/png": { extensions: [".png"], mediaType: "image" },
  "image/webp": { extensions: [".webp"], mediaType: "image" },
  "image/gif": { extensions: [".gif"], mediaType: "image" },
  "video/mp4": { extensions: [".mp4"], mediaType: "video" },
  "video/webm": { extensions: [".webm"], mediaType: "video" },
  "video/quicktime": { extensions: [".mov"], mediaType: "video" },
  "application/pdf": { extensions: [".pdf"], mediaType: "document" },
};

function ensureUploadDirExists() {
  const { UPLOAD_DIR } = getEnv();
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
  return UPLOAD_DIR;
}

export function resolveMediaType(mimeType) {
  return ALLOWED_MEDIA[mimeType]?.mediaType || null;
}

export function buildGeneratedFilename(originalname) {
  const ext = path.extname(originalname || "").toLowerCase();
  const safeExt = /^[.a-z0-9]{1,8}$/.test(ext) ? ext : "";
  return `${Date.now()}-${crypto.randomUUID()}${safeExt}`;
}

export function isCloudStorageConfigured() {
  return Boolean(getEnv().BLOB_READ_WRITE_TOKEN);
}

const diskStorage = multer.diskStorage({
  destination(_req, _file, cb) {
    try {
      const dir = ensureUploadDirExists();
      cb(null, dir);
    } catch (err) {
      cb(err);
    }
  },
  filename(_req, file, cb) {
    cb(null, buildGeneratedFilename(file.originalname));
  },
});

const memoryStorage = multer.memoryStorage();

function fileFilter(_req, file, cb) {
  const mimeRule = ALLOWED_MEDIA[file.mimetype];
  if (!mimeRule) {
    return cb(
      new ApiError(
        422,
        `Unsupported media MIME type: ${file.mimetype || "unknown"}`
      )
    );
  }

  const ext = path.extname(file.originalname || "").toLowerCase();
  if (!mimeRule.extensions.includes(ext)) {
    return cb(
      new ApiError(
        422,
        `File extension ${ext || "(none)"} does not match MIME type ${file.mimetype}`
      )
    );
  }

  return cb(null, true);
}

export function createUploadMiddleware() {
  const { MAX_FILE_SIZE, BLOB_READ_WRITE_TOKEN, IS_VERCEL } = getEnv();
  const useMemoryStorage = Boolean(BLOB_READ_WRITE_TOKEN) || IS_VERCEL;

  return multer({
    storage: useMemoryStorage ? memoryStorage : diskStorage,
    fileFilter,
    limits: {
      fileSize: MAX_FILE_SIZE,
      files: 5,
    },
  });
}
