import { Router } from "express";
import upload from "../middlewares/multer.middleware.js";
import {
    registeruser,
    loginuser,
    logoutUser,
    getCurrentUser,
    refreshAccessToken,
    forgotPassword,
    resetPassword,
    changePassword,
    changeProfile,
    updateProfileImage,
    updateCoverImage,
    followUser,
    unfollowUser
} from "../controllers/user.controllers.js";

import {verifyJWT} from "../middlewares/auth.middleware.js";

const router = Router();

// Public routes
router.post("/register", registeruser);
router.post("/login", loginuser);
router.post("/refresh-token", refreshAccessToken);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password/:token", resetPassword);

// Protected routes
router.get("/me", verifyJWT, getCurrentUser);
router.post("/logout", verifyJWT, logoutUser);
router.post("/change-password", verifyJWT, changePassword);
router.patch("/change-profile", verifyJWT, changeProfile);
router.patch(
    "/profile-image",
    verifyJWT,
    upload.single("profileImage"),
    updateProfileImage
);

router.patch("/cover-image", verifyJWT, upload.single("coverImage"), updateCoverImage);

router.post("/follow/:userId", verifyJWT, followUser);
router.delete("/unfollow/:userId", verifyJWT, unfollowUser);

export default router;
