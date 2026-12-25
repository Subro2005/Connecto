
import Post from "../models/post.models.js";
import {Apierror} from "../utils/Apierror.js";
import {ApiResponse} from "../utils/ApiResponse.js";
import {asyncHandler} from "../utils/asynchandler.js";
import cloudinary from "../utils/cloudinary.js";
import { unlink } from "node:fs/promises";


const createReel = asyncHandler(async (req, res) => {

    const { caption } = req.body;

    if (!req.file) {
        throw new Apierror(400, "Please upload a video");
    }

    let uploadedVideo;

    try {
        uploadedVideo = await cloudinary.uploader.upload(
            req.file.path,
            {
                folder: "public/temp",
                resource_type: "video"
            }
        );

        const reel = await Post.create({
            owner: req.user._id,
            caption,
            postType: "reel",
            media: [
                {
                    url: uploadedVideo.secure_url,
                    publicId: uploadedVideo.public_id,
                    type: "video"
                }
            ]
        });

        return res.status(201).json(
            new ApiResponse(
                201,
                reel,
                "Reel created successfully"
            )
        );

    } catch (error) {

        if (uploadedVideo) {
            await cloudinary.uploader.destroy(
                uploadedVideo.public_id,
                { resource_type: "video" }
            );
        }

        throw error;

    } finally {
        await unlink(req.file.path).catch(() => {});
    }
});


const toggleReelLike = asyncHandler(async (req, res) => {

    const { reelId } = req.params;

    const reel = await Post.findOne({
        _id: reelId,
        postType: "reel"
    });

    if (!reel) {
        throw new Apierror(404, "Reel not found");
    }

    const userId = req.user._id;

    const alreadyLiked = reel.likes.some(
        (id) => id.toString() === userId.toString()
    );

    const updatedReel = await Post.findByIdAndUpdate(
        reelId,
        alreadyLiked
            ? { $pull: { likes: userId } }
            : { $addToSet: { likes: userId } },
        { new: true }
    );

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                likeCount: updatedReel.likes.length,
                isLiked: !alreadyLiked
            },
            alreadyLiked ? "Reel unliked" : "Reel liked"
        )
    );
});



const getRandomReels = asyncHandler(async (req, res) => {

    const reels = await Post.aggregate([
        {
            $match: {
                postType: "reel"
            }
        },
        {
            $sample: {
                size: 10
            }
        }
    ]);

    const populatedReels = await Post.populate(reels, {
        path: "owner",
        select: "name username profileimage"
    });

    return res.status(200).json(
        new ApiResponse(
            200,
            populatedReels,
            "Random reels fetched successfully"
        )
    );
});



export {
    createReel,
    toggleReelLike,
    getRandomReels
};
