import { Router } from "express";
import { getChatUsers, getConversation, sendMessage } from "../controllers/message.controllers.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";

const router = Router();

router.get("/users", verifyJWT, getChatUsers);
router.get("/:userId", verifyJWT, getConversation);
router.post("/:userId", verifyJWT, sendMessage);

export default router;
