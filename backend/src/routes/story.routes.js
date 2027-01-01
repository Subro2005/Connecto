import { Router } from "express";
import { storyUpload } from "../middlewares/multer.middleware.js";
import {
    createStory,
    getStories,
    getUserStories,
    deleteStory,
    toggleStoryLike,
    replyToStory
} from "../controllers/story.controllers.js";

import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

router.post(
    "/create-story",
    verifyJWT,
    storyUpload,
    createStory
);
router.post("/like/:storyId", verifyJWT, toggleStoryLike);
router.post("/reply/:storyId", verifyJWT, replyToStory);
router.get("/stories", verifyJWT, getStories);
router.get("/user-stories/:userId", verifyJWT, getUserStories);
router.delete("/delete-story/:storyId", verifyJWT, deleteStory);

export default router;