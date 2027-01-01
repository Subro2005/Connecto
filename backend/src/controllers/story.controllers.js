
import Story from "../models/story.models.js";
import Message from "../models/message.models.js";
import {Apierror} from "../utils/Apierror.js";
import {ApiResponse} from "../utils/ApiResponse.js";
import {asyncHandler} from "../utils/asynchandler.js";
import cloudinary from "../utils/cloudinary.js";
import { unlink } from "node:fs/promises";
import mongoose from "mongoose";

const MAX_VIDEO_SECONDS = 30;

const createStory = asyncHandler(async (req, res) => {

    const mediaFile = req.files?.media?.[0];
    const musicFile = req.files?.music?.[0];
    const uploaded = [];

    try {
        if (!mediaFile) {
            throw new Apierror(400, "Story media is required");
        }

        const uploadedFile = await cloudinary.uploader.upload(mediaFile.path, {
            folder: "Connecto/stories",
            resource_type: "auto"
        });
        uploaded.push(uploadedFile);

        if (uploadedFile.duration > MAX_VIDEO_SECONDS + 1) {
            throw new Apierror(400, `Story videos can be up to ${MAX_VIDEO_SECONDS} seconds`);
        }

        let music;

        if (musicFile) {
            // Cloudinary stores audio under the "video" resource type
            const uploadedMusic = await cloudinary.uploader.upload(musicFile.path, {
                folder: "Connecto/music",
                resource_type: "video"
            });
            uploaded.push(uploadedMusic);
            music = { url: uploadedMusic.secure_url, publicId: uploadedMusic.public_id };
        }

        const position = (value) => {
            const number = Number(value ?? 50);
            return Number.isFinite(number) ? Math.min(100, Math.max(0, number)) : 50;
        };

        const story = await Story.create({
            owner: req.user._id,
            media: {
                url: uploadedFile.secure_url,
                publicId: uploadedFile.public_id,
                type: uploadedFile.resource_type === "video"
                    ? "video"
                    : "image"
            },
            music,
            caption: req.body.caption || "",
            overlayText: req.body.overlayText || "",
            textX: position(req.body.textX),
            textY: position(req.body.textY)
        });

        return res.status(201).json(
            new ApiResponse(
                201,
                story,
                "Story created successfully"
            )
        );

    } catch (error) {

        for (const file of uploaded) {
            await cloudinary.uploader.destroy(file.public_id, {
                resource_type: file.resource_type
            });
        }

        throw error;

    } finally {

        for (const file of [mediaFile, musicFile]) {
            if (file) await unlink(file.path).catch(() => {});
        }
    }
});


const findActiveStory = async (storyId) => {
    const story = mongoose.Types.ObjectId.isValid(storyId)
        && await Story.findOne({ _id: storyId, expiresAt: { $gt: new Date() } });

    if (!story) {
        throw new Apierror(404, "Story not found");
    }

    return story;
};


const toggleStoryLike = asyncHandler(async (req, res) => {

    const story = await findActiveStory(req.params.storyId);
    const alreadyLiked = story.likes.some((id) => String(id) === String(req.user._id));

    await Story.updateOne(
        { _id: story._id },
        alreadyLiked ? { $pull: { likes: req.user._id } } : { $addToSet: { likes: req.user._id } }
    );

    return res.status(200).json(
        new ApiResponse(200, { isLiked: !alreadyLiked }, alreadyLiked ? "Story unliked" : "Story liked")
    );
});


// A story reply arrives in the owner's Messages
const replyToStory = asyncHandler(async (req, res) => {

    const story = await findActiveStory(req.params.storyId);
    const text = typeof req.body.text === "string" ? req.body.text.trim() : "";

    if (!text) {
        throw new Apierror(400, "Reply cannot be empty");
    }

    if (String(story.owner) === String(req.user._id)) {
        throw new Apierror(400, "You cannot reply to your own story");
    }

    const message = await Message.create({
        sender: req.user._id,
        receiver: story.owner,
        text: `Replied to your story: ${text}`.slice(0, 2000)
    });

    return res.status(201).json(new ApiResponse(201, message, "Reply sent"));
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
            stories.map((story) => ({
                ...story.toObject(),
                isLiked: story.likes.some((id) => String(id) === String(req.user._id)),
                likeCount: story.likes.length
            })),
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

    if (story.music?.publicId) {
        await cloudinary.uploader.destroy(story.music.publicId, { resource_type: "video" });
    }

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
    deleteStory,
    toggleStoryLike,
    replyToStory
};