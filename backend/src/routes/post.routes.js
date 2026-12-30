
import { Router } from "express";

import {
    createPost,
    getFeedPosts,
    getUserPosts,
    updatePost,
    deletePost,
    toggleLike,
    toggleSave,
    getSavedPosts
} from "../controllers/post.controllers.js";

import { verifyJWT } from "../middlewares/auth.middleware.js";
import upload from "../middlewares/multer.middleware.js";

const router = Router();

// Create post with multiple images
router.post(
    "/create-post",
    verifyJWT,
    upload.array("images", 10),
    createPost
);

router.get("/feed", verifyJWT, getFeedPosts);
router.get("/user/:userId", verifyJWT, getUserPosts);
router.patch("/update/:postId", verifyJWT, updatePost);
router.delete("/delete/:postId", verifyJWT, deletePost);
router.post("/like/:postId", verifyJWT, toggleLike);

router.get("/saved", verifyJWT, getSavedPosts);
router.post("/save/:postId", verifyJWT, toggleSave);

export default router;
