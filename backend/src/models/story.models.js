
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

        // Position of the text, in percent of the photo/video
        textX: { type: Number, min: 0, max: 100, default: 50 },
        textY: { type: Number, min: 0, max: 100, default: 50 },

        music: {
            url: { type: String, default: "" },
            publicId: { type: String, default: "" }
        },

        likes: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "user"
            }
        ],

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
