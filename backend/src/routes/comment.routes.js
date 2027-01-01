import { Router } from "express";

import {
    addComment,
    getPostComments,
    updateComment,
    deleteComment,
    toggleCommentLike
} from "../controllers/comment.controllers.js";

import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();


router.post("/like/:commentId", verifyJWT, toggleCommentLike);
router.post("/:postId", verifyJWT, addComment);
router.get("/:postId", verifyJWT, getPostComments);

router.patch("/:commentId", verifyJWT, updateComment);
router.delete("/:commentId", verifyJWT, deleteComment);

export default router;