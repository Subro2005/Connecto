import Comment from "../models/comment.models.js";

// Adds the values the frontend needs for the logged-in user
const serializePosts = async (posts, user) => {
    const counts = await Comment.aggregate([
        { $match: { post: { $in: posts.map((post) => post._id) } } },
        { $group: { _id: "$post", count: { $sum: 1 } } }
    ]);

    const countByPost = new Map(counts.map((c) => [String(c._id), c.count]));
    const saved = new Set((user.savedposts || []).map(String));
    const following = new Set((user.following || []).map(String));

    return posts.map((post) => {
        const data = post.toObject ? post.toObject() : post;
        const likes = data.likes || [];
        // Reels come from aggregate(), so their owner is still a Mongoose document
        const author = data.owner?.toObject ? data.owner.toObject() : data.owner;
        const owner = author
            ? { ...author, isFollowing: following.has(String(author._id)) }
            : null;

        return {
            ...data,
            owner,
            likeCount: likes.length,
            isLiked: likes.some((id) => String(id) === String(user._id)),
            isSaved: saved.has(String(data._id)),
            commentCount: countByPost.get(String(data._id)) || 0
        };
    });
};

export { serializePosts };
