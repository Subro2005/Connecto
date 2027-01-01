import mongoose from "mongoose";

const commentSchema = new mongoose.Schema(
    {
        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "user",
            required: true
        },

        post: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "post",
            required: true
        },

        // Set when this comment is a reply
        parent: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Comment",
            default: null
        },

        likes: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "user"
            }
        ],

        content: {
            type: String,
            required: true,
            trim: true
        }
    },
    {
        timestamps: true
    }
);

const Comment = mongoose.model("Comment", commentSchema);

export default Comment;
