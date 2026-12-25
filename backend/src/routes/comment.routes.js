import { Router } from "express";

import {
    addComment,
    getPostComments
} from "../controllers/comment.controllers.js";

import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();


router.post("/:postId", verifyJWT, addComment);
router.get("/:postId", verifyJWT, getPostComments);

export default router;