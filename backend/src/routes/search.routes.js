import { Router } from "express";

import {
    searchUsers,
    searchPosts
} from "../controllers/search.controllers.js";

import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();


router.get("/users", verifyJWT, searchUsers);
router.get("/posts", verifyJWT, searchPosts);

export default router;