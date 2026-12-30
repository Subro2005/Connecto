import User from "../models/user.models.js";
import Post from "../models/post.models.js";
import {ApiResponse} from "../utils/ApiResponse.js";
import {Apierror} from "../utils/Apierror.js";
import {asyncHandler} from "../utils/asynchandler.js";
import { serializePosts } from "../utils/serializePosts.js";

// Escape so that input such as "(" is searched as plain text
const getSearchText = (value) => {
    const text = typeof value === "string" ? value.trim() : "";

    if (!text) {
        throw new Apierror(400, "Search query is required");
    }

    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

// Search users by name or username
const searchUsers = asyncHandler(async (req, res) => {

    const text = getSearchText(req.query.query);

    const users = await User.find({
        _id: { $ne: req.user._id },
        $or: [
            { username: { $regex: text, $options: "i" } },
            { name: { $regex: text, $options: "i" } }
        ]
    })
    .select("name username profileimage bio")
    .limit(20);

    const following = new Set(req.user.following.map(String));

    return res.status(200).json(
        new ApiResponse(
            200,
            users.map((user) => ({ ...user.toObject(), isFollowing: following.has(String(user._id)) })),
            "Users found successfully"
        )
    );
});


// Search normal posts by caption
const searchPosts = asyncHandler(async (req, res) => {

    const text = getSearchText(req.query.query);

    const posts = await Post.find({
        caption: { $regex: text, $options: "i" },
        postType: "post"
    })
    .populate("owner", "name username profileimage")
    .sort({ createdAt: -1 })
    .limit(20);

    return res.status(200).json(
        new ApiResponse(
            200,
            await serializePosts(posts, req.user),
            "Posts found successfully"
        )
    );
});

export {
    searchUsers,
    searchPosts
};
