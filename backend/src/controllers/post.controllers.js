
import Post from "../models/post.models.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import cloudinary from "../utils/cloudinary.js";
import { unlink } from "node:fs/promises";
import Comment from "../models/comment.models.js";
import User from "../models/user.models.js";
import { serializePosts } from "../utils/serializePosts.js";
import { Apierror } from "../utils/Apierror.js";
import {asyncHandler} from "../utils/asynchandler.js";


const createPost = asyncHandler(async (req, res) => {

    const { caption } = req.body;

    if (!req.files || req.files.length === 0) {
        throw new Apierror(400, "Please upload at least one image");
    }

    const uploadedMedia = [];
    const removeTempFiles = () =>
        Promise.all(req.files.map((file) => unlink(file.path).catch(() => {})));

    if (req.files.some((file) => !file.mimetype.startsWith("image/"))) {
        await removeTempFiles();
        throw new Apierror(400, "Posts accept images only. Upload videos as reels");
    }

    try {
        for (const file of req.files) {

            const uploaded = await cloudinary.uploader.upload(
                file.path,
                {
                    folder: "Connecto/posts",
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
    } finally {
        await removeTempFiles();
    }
});


const getFeedPosts = asyncHandler(async (req, res) => {

    const posts = await Post.find()
        .populate("owner", "name username profileimage")
        .sort({ createdAt: -1 });

    return res.status(200).json(
        new ApiResponse(
            200,
            await serializePosts(posts, req.user),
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
            await serializePosts(posts, req.user),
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

    post.caption = typeof caption === "string" ? caption : post.caption;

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
        await cloudinary.uploader.destroy(media.publicId, {
            resource_type: media.type
        });
    }

    await Comment.deleteMany({ post: post._id });
    await User.updateMany({ savedposts: post._id }, { $pull: { savedposts: post._id } });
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



const toggleSave = asyncHandler(async (req, res) => {

    const { postId } = req.params;

    if (!(await Post.exists({ _id: postId }))) {
        throw new Apierror(404, "Post not found");
    }

    const alreadySaved = req.user.savedposts.some((id) => String(id) === postId);

    await User.updateOne(
        { _id: req.user._id },
        alreadySaved
            ? { $pull: { savedposts: postId } }
            : { $addToSet: { savedposts: postId } }
    );

    return res.status(200).json(
        new ApiResponse(200, { isSaved: !alreadySaved }, alreadySaved ? "Post unsaved" : "Post saved")
    );
});


const getSavedPosts = asyncHandler(async (req, res) => {

    const posts = await Post.find({ _id: { $in: req.user.savedposts } })
        .populate("owner", "name username profileimage")
        .sort({ createdAt: -1 });

    return res.status(200).json(
        new ApiResponse(200, await serializePosts(posts, req.user), "Saved posts fetched successfully")
    );
});


export {
    toggleSave,
    getSavedPosts,
    createPost,
    getFeedPosts,
    getUserPosts,
    updatePost,
    deletePost,
    toggleLike
};
