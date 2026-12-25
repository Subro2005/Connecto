
import User from "../models/user.models.js";
import Post from "../models/post.models.js";
import {ApiResponse} from "../utils/ApiResponse.js";
import {Apierror} from "../utils/Apierror.js";
import {asyncHandler} from "../utils/asynchandler.js";

// Search users by username only
const searchUsers = asyncHandler(async (req, res) => {

    const { query } = req.query;

    if (!query || !query.trim()) {
        throw new Apierror(400, "Search query is required");
    }

    const users = await User.find({
        username: {
            $regex: `^${query.trim()}`,
            $options: "i"
        }
    })
    .select("name username profileimage")
    .limit(20);

    return res.status(200).json(
        new ApiResponse(
            200,
            users,
            "Users found successfully"
        )
    );
});


// Search normal posts by caption
const searchPosts = asyncHandler(async (req, res) => {

    const { query } = req.query;

    if (!query || !query.trim()) {
        throw new Apierror(400, "Search query is required");
    }

    const posts = await Post.find({
        caption: { $regex: query.trim(), $options: "i" },
        postType: "post"
    })
    .populate("owner", "name username profileimage")
    .sort({ createdAt: -1 })
    .limit(20);

    return res.status(200).json(
        new ApiResponse(
            200,
            posts,
            "Posts found successfully"
        )
    );
});

export {
    searchUsers,
    searchPosts
};
