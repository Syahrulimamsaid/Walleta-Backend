import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import { env } from "../../config/env";
import { BadRequestException } from "../exceptions/app.exception";

const ALLOWED_RECEIPT_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const ALLOWED_RECEIPT_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".pdf"]);

const MAX_RECEIPT_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

function ensureUploadDir(): string {
  const dir = path.resolve(process.cwd(), env.UPLOAD_DIR);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, ensureUploadDir());
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uniqueName = `${Date.now()}-${crypto.randomUUID()}${ext}`;
    cb(null, uniqueName);
  },
});

export const receiptUploadMiddleware = multer({
  storage,
  limits: {
    fileSize: MAX_RECEIPT_FILE_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_RECEIPT_MIME_TYPES.has(file.mimetype) || !ALLOWED_RECEIPT_EXTENSIONS.has(ext)) {
      cb(
        new BadRequestException(
          "Invalid receipt file type. Allowed types: JPEG, PNG, WEBP, PDF",
        ),
      );
      return;
    }
    cb(null, true);
  },
});
