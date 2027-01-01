import User from "../models/user.models.js"
import {Apierror} from "../utils/Apierror.js"
import {ApiResponse} from "../utils/ApiResponse.js"
import { asyncHandler } from "../utils/asynchandler.js"
import jwt from "jsonwebtoken";
import crypto from "crypto"
import cloudinary from "../utils/cloudinary.js";
import { unlink } from "node:fs/promises";
import sendEmail from "../utils/sendEmail.js";
import { cookieOptions, setAuthCookies } from "../utils/cookies.js";
import mongoose from "mongoose";





const registeruser = asyncHandler(async (req, res) => {
    try {
        const { name, username, email, password } = req.body;

        // Normalize user input
        const normalizedName = name?.trim();
        const normalizedUsername = username?.trim().toLowerCase();
        const normalizedEmail = email?.trim().toLowerCase();

        // Validate required fields
        if (!normalizedName || !normalizedUsername || !normalizedEmail || !password) {
            throw new Apierror(
                400,
                "Name, username, email and password are required"
            );
        }

        if (password.length < 8) {
            throw new Apierror(400, "Password must be at least 8 characters long");
        }

        if (!/^[a-z0-9._]{3,30}$/.test(normalizedUsername)) {
            throw new Apierror(400, "Username must be 3-30 characters: letters, numbers, dot or underscore");
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            throw new Apierror(400, "Enter a valid email address");
        }

        // Check whether username or email already exists
        const existeduser = await User.findOne({
            $or: [
                { username: normalizedUsername },
                { email: normalizedEmail }
            ]
        });

        if (existeduser) {
            throw new Apierror(409, "Username or email already exists");
        }

        // Create new user
        const newuser = await User.create({
            name: normalizedName,
            username: normalizedUsername,
            email: normalizedEmail,
            password
        });

        // Fetch user without sensitive fields
        const createduser = await User.findById(newuser._id)
            .select("-password -refreshToken -resetPasswordToken -resetPasswordExpiry");

        if (!createduser) {
            throw new Apierror(500, "Unable to retrieve the created user");
        }

        // Send response
        return res.status(201).json(
            new ApiResponse(
                201,
                createduser,
                "User registered successfully"
            )
        );

    } catch (error) {
        if (error.code === 11000) {
            throw new Apierror(409, "Username or email already exists");
        }

        throw error;
    }
});




const loginuser = asyncHandler(async (req, res) => {

    const { identifier, password, rememberMe } = req.body;
    const remember = rememberMe === true;
    const normalizedIdentifier = identifier?.trim().toLowerCase();

if (!normalizedIdentifier || !password) {
    throw new Apierror(400, "Identifier and password are required");
}

const newuser = await User.findOne({
    $or: [
        { email: normalizedIdentifier },
        { username: normalizedIdentifier }
    ]
}).select("+password");

    if (!newuser) {
    throw new Apierror(401, "Invalid credentials");
}

    const checkuser = await newuser.isPasswordCorrect(password);

    if (!checkuser) {
        throw new Apierror(401, "Invalid credentials");
    }


    const accessToken = newuser.generateAccessToken();
    const refreshToken = newuser.generateRefreshToken(remember);

    newuser.refreshToken = refreshToken;

    await newuser.save({
        validateBeforeSave: false
    });

    const loggedinuser = await User
        .findById(newuser._id)
        .select("-password -refreshToken");

    setAuthCookies(res, accessToken, refreshToken, remember);

    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                {
                    user: loggedinuser,
                },
                "User logged in successfully"
            )
        );
});

const refreshAccessToken= asyncHandler(async(req,res)=>{
    const incomingRefreshToken = req.cookies?.refreshToken || req.body?.refreshToken;

    if(!incomingRefreshToken){
        throw new Apierror(401,"No Refresh Token Found")
    }

   let decoded;

try {
    decoded = jwt.verify(
        incomingRefreshToken,
        process.env.REFRESH_TOKEN_SECRET
    );
} catch (error) {
    throw new Apierror(401, "Invalid or expired refresh token");
}

    const user = await User.findById(decoded?.id);
    

  if (!user || incomingRefreshToken !== user.refreshToken) {
    throw new Apierror(401, "Invalid or expired refresh token");
}

    const accessToken=user.generateAccessToken();
    const newrefreshToken=user.generateRefreshToken(decoded.remember);

    user.refreshToken = newrefreshToken;

await user.save({
    validateBeforeSave: false
});

    setAuthCookies(res, accessToken, newrefreshToken, decoded.remember);

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            {},
            "Access token refreshed"
        )
    );

})


const logoutUser = asyncHandler(async(req,res)=>{
    await User.findByIdAndUpdate(req.user._id,
        {
        $unset:{
            refreshToken:1
        }
    })

    const options = cookieOptions();

    return res
    .status(200)
    .clearCookie("refreshToken",options)
    .clearCookie("accessToken",options)
    .json(new ApiResponse(200,{},"user logout Successfully"))
})


const getCurrentUser=asyncHandler(async(req,res)=>{
    return res
    .status(200)
    .json(new ApiResponse(200,req.user,"user feteched successfully"))
})

const forgotPassword = asyncHandler(async (req, res) => {

    const { email } = req.body;
    const normalizedEmail = email?.trim().toLowerCase();

    if (!normalizedEmail) {
        throw new Apierror(400, "Email is required");
    }

    // Find the user
    const user = await User.findOne({ email: normalizedEmail });

if (!user) {
    return res.status(200).json(
        new ApiResponse(
            200,
            {},
            "If the account exists, password reset instructions will be sent"
        )
    );
}

    // 1. Create ORIGINAL reset token
    const resetToken = crypto
        .randomBytes(32)
        .toString("hex");

    // 2. Hash the reset token
    const hashedToken = crypto
        .createHash("sha256")
        .update(resetToken)
        .digest("hex");

    // 3. Store HASHED token in MongoDB
    user.resetPasswordToken = hashedToken;

    // Token expires after 15 minutes
    user.resetPasswordExpiry =
        Date.now() + 15 * 60 * 1000;

    await user.save({
        validateBeforeSave: false
    });

    // 4. Create reset link containing ORIGINAL token
    const resetLink =
    `${process.env.FRONTEND_URL}/reset-password.html?token=${resetToken}`;

try {
    await sendEmail(
        normalizedEmail,
        "Reset Your Connecto Password",
        `
            <h2>Password Reset Request</h2>
            <p>You requested to reset your Connecto password.</p>
            <p>Click the link below to reset your password:</p>
            <a href="${resetLink}">Reset Password</a>
            <p>This link expires in 15 minutes.</p>
            <p>If you did not request this, please ignore this email.</p>
        `
    );
} catch (error) {
    console.log("Email sending failed:", error.message);

    // Local testing only: print the link in the server terminal
    if (process.env.NODE_ENV !== "production") {
        console.log("Reset link:", resetLink);
    }
}


    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            {},
            "If the account exists, password reset instructions will be sent"
        )
    );
});

const resetPassword = asyncHandler(async (req, res) => {

    // ABC123 comes from /reset-password/ABC123
    const { token } = req.params;

    // User types this in the reset password form
    const { newPassword } = req.body;

    if (!token || !newPassword) {
        throw new Apierror(
            400,
            "Token and new password are required"
        );
    }
    if (newPassword.length < 8) {
    throw new Apierror(
        400,
        "Password must be at least 8 characters long"
    );
}

    // Hash ABC123 again
    const hashedToken = crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");

    // Find user whose stored hash matches
    // AND whose token hasn't expired
    const user = await User.findOne({
        resetPasswordToken: hashedToken,

        resetPasswordExpiry: {
            $gt: Date.now()
        }
    });

    if (!user) {
        throw new Apierror(
            400,
            "Reset token is invalid or expired"
        );
    }

    // Set new password
    user.password = newPassword;

    // Reset token cannot be used again
    user.resetPasswordToken = undefined;
    user.resetPasswordExpiry = undefined;
    // Sign out existing sessions
    user.refreshToken = undefined;

    // Your pre("save") hashes newPassword automatically
    await user.save();

    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                {},
                "Password reset successfully"
            )
        );
});

const changePassword=asyncHandler(async(req,res)=>{
    
    const {oldPassword,newPassword}=req.body;

    if(!oldPassword ||!newPassword ){
        throw new Apierror(400,"Enter your Password")
    }
    if (newPassword.length < 8) {
    throw new Apierror(
        400,
        "New password must be at least 8 characters long"
    );
}

    const user=await User.findById(req.user._id).select("+password");

    if(!user){
        throw new Apierror(400,"user not found");
    }

    const iscorrect=await user.isPasswordCorrect(oldPassword);

    if(!iscorrect){
        throw new Apierror(400,"old password not correct");
    }

     user.password = newPassword;
user.refreshToken = undefined;

await user.save();

    return res
    .status(200)
    .json(new ApiResponse(200,{},"password chnsaged successfully"))
})


const changeProfile = asyncHandler(async (req, res) => {

    try {
        const { name, username, bio } = req.body;

        const updateData = {};

        if (name !== undefined) {
            updateData.name = String(name).trim();

            if (!updateData.name) {
                throw new Apierror(400, "Name cannot be empty");
            }
        }

        if (username !== undefined) {
            updateData.username = username.trim().toLowerCase();
        }

        if (username !== undefined && !updateData.username) {
            throw new Apierror(400, "Username cannot be empty");
        }

        if (username !== undefined && !/^[a-z0-9._]{3,30}$/.test(updateData.username)) {
            throw new Apierror(400, "Username must be 3-30 characters: letters, numbers, dot or underscore");
        }

        if (bio !== undefined) {
            updateData.bio = String(bio).trim();

            if (updateData.bio.length > 160) {
                throw new Apierror(400, "Bio must be 160 characters or less");
            }
        }

        if (Object.keys(updateData).length === 0) {
            throw new Apierror(400, "No profile details provided");
        }

        if (username !== undefined) {
            const existingUser = await User.findOne({
                username: updateData.username,
                _id: { $ne: req.user._id }
            });

            if (existingUser) {
                throw new Apierror(409, "Username already exists");
            }
        }

        const updateduser = await User.findByIdAndUpdate(
            req.user._id,
            { $set: updateData },
            { new: true, runValidators: true }
        ).select("-password -refreshToken");

        if (!updateduser) {
            throw new Apierror(404, "User not found");
        }

        return res.status(200).json(
            new ApiResponse(
                200,
                updateduser,
                "Profile updated successfully"
            )
        );

    } catch (error) {

        if (error.code === 11000) {
            throw new Apierror(409, "Username already exists");
        }

        throw error;
    }
});


const updateProfileImage = asyncHandler(async (req, res) => {

    if (!req.file) {
        throw new Apierror(400, "Profile image is required");
    }
    if (!req.file.mimetype.startsWith("image/")) {
        await unlink(req.file.path).catch(() => {});
        throw new Apierror(400, "Profile image must be an image");
    }
    const currentUser = await User.findById(req.user._id);
    if (!currentUser) {
    throw new Apierror(404, "User not found");
}

const oldPublicId = currentUser.profileimagepublicid;
let upload;

try {
    upload = await cloudinary.uploader.upload(req.file.path);
} finally {
    await unlink(req.file.path);
}

    if (!upload) {
        throw new Apierror(500, "Failed to upload");
    }

    const updateduser = await User.findByIdAndUpdate(
        req.user._id,
        {
            $set: {
                profileimage: upload.secure_url,
                profileimagepublicid: upload.public_id
            }
        },
        {
            new: true
        }
    ).select("-password -refreshToken");
    if (!updateduser) {
    throw new Apierror(404, "User not found");
}
    if (oldPublicId) {
    try {
        await cloudinary.uploader.destroy(oldPublicId);
    } catch (error) {
        console.error("Old profile image deletion failed:", error);
    }
}

    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                updateduser,
                "Profile image updated successfully"
            )
        );
});

const updateCoverImage = asyncHandler(async (req, res) => {

    if (!req.file) {
        throw new Apierror(400, "Cover image is required");
    }

    let upload;

    try {
        if (!req.file.mimetype.startsWith("image/")) {
            throw new Apierror(400, "Cover image must be an image");
        }

        upload = await cloudinary.uploader.upload(req.file.path, { folder: "Connecto/covers" });
    } finally {
        await unlink(req.file.path).catch(() => {});
    }

    const oldPublicId = req.user.coverimagepublicid;

    const updateduser = await User.findByIdAndUpdate(
        req.user._id,
        { $set: { coverimage: upload.secure_url, coverimagepublicid: upload.public_id } },
        { new: true }
    ).select("-password -refreshToken");

    if (oldPublicId) {
        await cloudinary.uploader.destroy(oldPublicId).catch((error) => {
            console.error("Old cover image deletion failed:", error);
        });
    }

    return res.status(200).json(
        new ApiResponse(200, updateduser, "Cover image updated successfully")
    );
});

const followUser = asyncHandler(async (req, res) => {

    // My ID
    const currentUserId = req.user._id;
    

    // ID of the person I want to follow
    const targetUserId = req.params.userId;
    if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
    throw new Apierror(400, "Invalid user ID");
} 

    // Cannot follow yourself
    if (currentUserId.toString() === targetUserId) {
        throw new Apierror(400, "You cannot follow yourself");
    }

    // Find both users
    const currentUser = await User.findById(currentUserId);
    const targetUser = await User.findById(targetUserId);

    if (!targetUser) {
        throw new Apierror(404, "User not found");
    }
    if (!currentUser) {
    throw new Apierror(404, "Current user not found");
}

    // Check if already following
    if (currentUser.following.some(
    id => id.toString() === targetUserId
)) {
    throw new Apierror(400, "You are already following this user");
}

    await User.updateOne(
        { _id: currentUserId },
        { $addToSet: { following: targetUserId } }
    );

    await User.updateOne(
        { _id: targetUserId },
        { $addToSet: { followers: currentUserId } }
    );

    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                {},
                "User followed successfully"
            )
        );
});


const unfollowUser = asyncHandler(async (req, res) => {

    const { userId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
        throw new Apierror(400, "Invalid user ID");
    }

    if (req.user._id.toString() === userId) {
        throw new Apierror(400, "You cannot unfollow yourself");
    }

    const currentUser = await User.findById(req.user._id);
    const targetUser = await User.findById(userId);

    if (!currentUser || !targetUser) {
        throw new Apierror(404, "User not found");
    }

    const isFollowing = currentUser.following.some(
        (id) => id.toString() === userId
    );

    if (!isFollowing) {
        throw new Apierror(400, "You are not following this user");
    }

    await User.updateOne(
        { _id: req.user._id },
        { $pull: { following: userId } }
    );

    await User.updateOne(
        { _id: userId },
        { $pull: { followers: req.user._id } }
    );

    return res.status(200).json(
        new ApiResponse(200, {}, "User unfollowed successfully")
    );
});



export {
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
    unfollowUser,
}


