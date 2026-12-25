
import Post from "../models/post.models.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { v2 as cloudinary } from "cloudinary";
import { Apierror } from "../utils/Apierror.js";
import {asyncHandler} from "../utils/asynchandler.js";


const createPost = asyncHandler(async (req, res) => {

    const { caption } = req.body;

    if (!req.files || req.files.length === 0) {
        throw new Apierror(400, "Please upload at least one image");
    }

    const uploadedMedia = [];

    try {
        for (const file of req.files) {

            const uploaded = await cloudinary.uploader.upload(
                file.path,
                {
                    folder: "public/temp",
                    resource_type: "image"
                }
            );

            uploadedMedia.push({
                url: uploaded.secure_url,
                publicId: uploaded.public_id,
                type: "image"
            });
        }

        const post = await Post.create({
            owner: req.user._id,
            caption,
            media: uploadedMedia,
            postType: "post"
        });

        return res.status(201).json(
            new ApiResponse(
                201,
                post,
                "Post created successfully"
            )
        );

    } catch (error) {

        for (const media of uploadedMedia) {
            await cloudinary.uploader.destroy(media.publicId);
        }

        throw error;
    }
});


const getFeedPosts = asyncHandler(async (req, res) => {

    const posts = await Post.find()
        .populate("owner", "name username profileimage")
        .sort({ createdAt: -1 });

    return res.status(200).json(
        new ApiResponse(
            200,
            posts,
            "Feed posts fetched successfully"
        )
    );
});


const getUserPosts = asyncHandler(async (req, res) => {

    const { userId } = req.params;

    const posts = await Post.find({ owner: userId })
        .populate("owner", "name username profileimage")
        .sort({ createdAt: -1 });

    return res.status(200).json(
        new ApiResponse(
            200,
            posts,
            "User posts fetched successfully"
        )
    );
});


const updatePost = asyncHandler(async (req, res) => {

    const { postId } = req.params;
    const { caption } = req.body;

    const post = await Post.findById(postId);

    if (!post) {
        throw new Apierror(404, "Post not found");
    }

    if (post.owner.toString() !== req.user._id.toString()) {
        throw new Apierror(403, "You cannot update this post");
    }

    post.caption = caption;

    await post.save();

    return res.status(200).json(
        new ApiResponse(
            200,
            post,
            "Post updated successfully"
        )
    );
});



const deletePost = asyncHandler(async (req, res) => {

    const { postId } = req.params;

    const post = await Post.findById(postId);

    if (!post) {
        throw new Apierror(404, "Post not found");
    }

    if (post.owner.toString() !== req.user._id.toString()) {
        throw new Apierror(403, "You cannot delete this post");
    }

    for (const media of post.media) {
        await cloudinary.uploader.destroy(media.publicId);
    }

    await post.deleteOne();

    return res.status(200).json(
        new ApiResponse(
            200,
            {},
            "Post deleted successfully"
        )
    );
});


const toggleLike = asyncHandler(async (req, res) => {

    const { postId } = req.params;

    const post = await Post.findById(postId);

    if (!post) {
        throw new Apierror(404, "Post not found");
    }

    const userId = req.user._id;

    const alreadyLiked = post.likes.some(
        (id) => id.toString() === userId.toString()
    );

    if (alreadyLiked) {
        await Post.findByIdAndUpdate(postId, {
            $pull: { likes: userId }
        });
    } else {
        await Post.findByIdAndUpdate(postId, {
            $addToSet: { likes: userId }
        });
    }

    const updatedPost = await Post.findById(postId);

    return res.status(200).json(
        new ApiResponse(
            200,
            {
                likes: updatedPost.likes,
                likeCount: updatedPost.likes.length,
                isLiked: !alreadyLiked
            },
            alreadyLiked ? "Post unliked" : "Post liked"
        )
    );
});



export {
    createPost,
    getFeedPosts,
    getUserPosts,
    updatePost,
    deletePost,
    toggleLike
};
