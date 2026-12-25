import { Router } from "express";
import upload from "../middlewares/multer.middleware.js";

import {
    createReel,
    toggleReelLike,
    getRandomReels
} from "../controllers/reels.controllers.js";

import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

router.post("/create-reel",verifyJWT,upload.single("video"),createReel);
router.get("/random", verifyJWT, getRandomReels);
router.post("/like/:reelId", verifyJWT, toggleReelLike);

export default router;