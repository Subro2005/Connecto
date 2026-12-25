import { Router } from "express";
import upload from "../middlewares/multer.middleware.js";
import {
    createStory,
    getStories,
    getUserStories,
    deleteStory
} from "../controllers/story.controllers.js";

import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

router.post(
    "/create-story",
    verifyJWT,
    upload.single("media"),
    createStory
);
router.get("/stories", verifyJWT, getStories);
router.get("/user-stories/:userId", verifyJWT, getUserStories);
router.delete("/delete-story/:storyId", verifyJWT, deleteStory);

export default router;