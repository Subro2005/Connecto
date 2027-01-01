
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

    let parent = null;
    const { parentId } = req.body;

    if (parentId) {
        const target = mongoose.Types.ObjectId.isValid(parentId)
            && await Comment.findOne({ _id: parentId, post: postId });

        if (!target) {
            throw new Apierror(404, "Comment not found");
        }

        // A reply to a reply stays under the first comment
        parent = target.parent || target._id;
    }

    const comment = await Comment.create({
        parent,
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
            comments.map((comment) => ({
                ...comment.toObject(),
                likeCount: comment.likes.length,
                isLiked: comment.likes.some((id) => String(id) === String(req.user._id))
            })),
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

    await Comment.deleteMany({ parent: comment._id });
    await comment.deleteOne();

    return res.status(200).json(
        new ApiResponse(
            200,
            {},
            "Comment deleted successfully"
        )
    );
});


const toggleCommentLike = asyncHandler(async (req, res) => {

    const { commentId } = req.params;

    const comment = mongoose.Types.ObjectId.isValid(commentId)
        && await Comment.findById(commentId);

    if (!comment) {
        throw new Apierror(404, "Comment not found");
    }

    const alreadyLiked = comment.likes.some((id) => String(id) === String(req.user._id));

    const updated = await Comment.findByIdAndUpdate(
        commentId,
        alreadyLiked ? { $pull: { likes: req.user._id } } : { $addToSet: { likes: req.user._id } },
        { new: true }
    );

    return res.status(200).json(
        new ApiResponse(
            200,
            { likeCount: updated.likes.length, isLiked: !alreadyLiked },
            alreadyLiked ? "Comment unliked" : "Comment liked"
        )
    );
});


export {
    toggleCommentLike,
    addComment,
    getPostComments,
    updateComment,
    deleteComment
};

