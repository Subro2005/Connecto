
import Story from "../models/story.models.js";
import {Apierror} from "../utils/Apierror.js";
import {ApiResponse} from "../utils/ApiResponse.js";
import {asyncHandler} from "../utils/asynchandler.js";
import cloudinary from "../utils/cloudinary.js";
import { unlink } from "node:fs/promises";
import mongoose from "mongoose";

const createStory = asyncHandler(async (req, res) => {

    if (!req.file) {
        throw new Apierror(400, "Story media is required");
    }

    let uploadedFile;

    try {
        uploadedFile = await cloudinary.uploader.upload(req.file.path, {
            folder: "Connecto/stories",
            resource_type: "auto"
        });

        const story = await Story.create({
            owner: req.user._id,
            media: {
                url: uploadedFile.secure_url,
                publicId: uploadedFile.public_id,
                type: uploadedFile.resource_type === "video"
                    ? "video"
                    : "image"
            },
            caption: req.body.caption || "",
            overlayText: req.body.overlayText || ""
        });

        return res.status(201).json(
            new ApiResponse(
                201,
                story,
                "Story created successfully"
            )
        );

    } catch (error) {

        if (uploadedFile) {
            await cloudinary.uploader.destroy(uploadedFile.public_id, {
                resource_type: uploadedFile.resource_type
            });
        }

        throw error;

    } finally {

        await unlink(req.file.path).catch(() => {});
    }
});


const getStories = asyncHandler(async (req, res) => {

    const stories = await Story.find({
        expiresAt: { $gt: new Date() }
    })
    .populate("owner", "name username profileimage")
    .sort({ createdAt: -1 });

    return res.status(200).json(
        new ApiResponse(
            200,
            stories,
            "Stories fetched successfully"
        )
    );
});


const getUserStories = asyncHandler(async (req, res) => {

    const { userId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
        throw new Apierror(400, "Invalid user ID");
    }

    const stories = await Story.find({
        owner: userId,
        expiresAt: { $gt: new Date() }
    })
    .populate("owner", "name username profileimage")
    .sort({ createdAt: 1 });

    return res.status(200).json(
        new ApiResponse(
            200,
            stories,
            "User stories fetched successfully"
        )
    );
});


const deleteStory = asyncHandler(async (req, res) => {

    const { storyId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(storyId)) {
        throw new Apierror(400, "Invalid story ID");
    }

    const story = await Story.findById(storyId);

    if (!story) {
        throw new Apierror(404, "Story not found");
    }

    if (story.owner.toString() !== req.user._id.toString()) {
        throw new Apierror(403, "You cannot delete this story");
    }

    await cloudinary.uploader.destroy(story.media.publicId, {
        resource_type: story.media.type === "video" ? "video" : "image"
    });

    await story.deleteOne();

    return res.status(200).json(
        new ApiResponse(
            200,
            {},
            "Story deleted successfully"
        )
    );
});


export {
    createStory,
    getStories,
    getUserStories,
    deleteStory
};