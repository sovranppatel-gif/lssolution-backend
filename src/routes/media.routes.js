import { Router } from "express";
import {
  deleteMedia,
  getMediaById,
  listMedia,
  updateMediaMetadata,
  uploadMedia,
} from "../controllers/media.controller.js";
import {
  authenticate,
  authorize,
  enforcePasswordChanged,
  ROLE_GROUPS,
} from "../middleware/auth.middleware.js";
import { createUploadMiddleware } from "../middleware/upload.middleware.js";
import { validateRequest } from "../middleware/validate.middleware.js";
import { idParamSchema, listQuerySchema } from "../validators/common.validator.js";
import { updateMediaSchema } from "../validators/content.validator.js";

const router = Router();
const upload = createUploadMiddleware();

router.use(authenticate, enforcePasswordChanged, authorize(...ROLE_GROUPS.ALL_ADMINS));

router.get("/", validateRequest({ query: listQuerySchema }), listMedia);
router.get("/:id", validateRequest({ params: idParamSchema }), getMediaById);
router.post("/", upload.single("file"), uploadMedia);
router.post("/upload", upload.single("file"), uploadMedia);
router.patch(
  "/:id",
  validateRequest({ params: idParamSchema, body: updateMediaSchema }),
  updateMediaMetadata
);
router.delete(
  "/:id",
  authorize(...ROLE_GROUPS.PUBLISHERS),
  validateRequest({ params: idParamSchema }),
  deleteMedia
);

export default router;
