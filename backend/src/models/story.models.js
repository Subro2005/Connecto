
import mongoose from "mongoose";

const storySchema = new mongoose.Schema(
    {
        owner: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "user",
            required: true
        },

        media: {
            url: {
                type: String,
                required: true
            },
            publicId: {
                type: String,
                required: true
            },
            type: {
                type: String,
                enum: ["image", "video"],
                required: true
            }
        },

        caption: {
            type: String,
            trim: true,
            default: ""
        },

        overlayText: {
            type: String,
            trim: true,
            default: ""
        },

        expiresAt: {
            type: Date,
            default: () => new Date(Date.now() + 24 * 60 * 60 * 1000)
        }
    },
    { timestamps: true }
);

// Automatically delete expired stories
storySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const Story = mongoose.model("Story", storySchema);

export default Story;
