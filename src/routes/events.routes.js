import { Router } from "express";
import { getEnv } from "../config/env.js";
import {
  getPersistentResourceVersions,
  registerSseClient,
} from "../services/realtime.service.js";
import { sendSuccess } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const router = Router();

router.get("/content", asyncHandler(registerSseClient));

router.get(
  "/version",
  asyncHandler(async (_req, res) => {
    const { IS_VERCEL } = getEnv();
    res.setHeader("Cache-Control", "no-store, max-age=0");
    const versions = await getPersistentResourceVersions();
    return sendSuccess(res, {
      message: "Current CMS resource versions fetched successfully",
      data: {
        mode: IS_VERCEL ? "serverless-polling" : "sse",
        versions,
        serverTime: new Date().toISOString(),
      },
    });
  })
);

export default router;
