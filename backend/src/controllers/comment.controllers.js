
import Comment from "../models/comment.models.js";
import Post from "../models/post.models.js";
import {Apierror} from "../utils/Apierror.js";
import {ApiResponse} from "../utils/ApiResponse.js";
import {asyncHandler} from "../utils/asynchandler.js";
import mongoose from "mongoose";


const addComment = asyncHandler(async (req, res) => {

    const { postId } = req.params;
    const { content } = req.body;

    if (!mongoose.Types.ObjectId.isValid(postId)) {
        throw new Apierror(400, "Invalid post ID");
    }

    if (!content || !content.trim()) {
        throw new Apierror(400, "Comment cannot be empty");
    }

    const post = await Post.findById(postId);

    if (!post) {
        throw new Apierror(404, "Post not found");
    }

    const comment = await Comment.create({
        owner: req.user._id,
        post: postId,
        content: content.trim()
    });

    const populatedComment = await Comment.findById(comment._id)
        .populate("owner", "name username profileimage");

    return res.status(201).json(
        new ApiResponse(
            201,
            populatedComment,
            "Comment added successfully"
        )
    );
});


const getPostComments = asyncHandler(async (req, res) => {

    const { postId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(postId)) {
        throw new Apierror(400, "Invalid post ID");
    }

    const post = await Post.findById(postId);

    if (!post) {
        throw new Apierror(404, "Post not found");
    }

    const comments = await Comment.find({ post: postId })
        .populate("owner", "name username profileimage")
        .sort({ createdAt: -1 });

    return res.status(200).json(
        new ApiResponse(
            200,
            comments,
            "Comments fetched successfully"
        )
    );
});


const updateComment = asyncHandler(async (req, res) => {

    const { commentId } = req.params;
    const { content } = req.body;

    if (!mongoose.Types.ObjectId.isValid(commentId)) {
        throw new Apierror(400, "Invalid comment ID");
    }

    if (!content || !content.trim()) {
        throw new Apierror(400, "Comment cannot be empty");
    }

    const comment = await Comment.findById(commentId);

    if (!comment) {
        throw new Apierror(404, "Comment not found");
    }

    if (comment.owner.toString() !== req.user._id.toString()) {
        throw new Apierror(403, "You cannot update this comment");
    }

    comment.content = content.trim();

    await comment.save();

    return res.status(200).json(
        new ApiResponse(
            200,
            comment,
            "Comment updated successfully"
        )
    );
});


const deleteComment = asyncHandler(async (req, res) => {

    const { commentId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(commentId)) {
        throw new Apierror(400, "Invalid comment ID");
    }

    const comment = await Comment.findById(commentId);

    if (!comment) {
        throw new Apierror(404, "Comment not found");
    }

    if (comment.owner.toString() !== req.user._id.toString()) {
        throw new Apierror(403, "You cannot delete this comment");
    }

    await comment.deleteOne();

    return res.status(200).json(
        new ApiResponse(
            200,
            {},
            "Comment deleted successfully"
        )
    );
});


export {
    addComment,
    getPostComments,
    updateComment,
    deleteComment
};

