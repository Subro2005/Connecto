import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
    {
        sender: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
        receiver: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
        text: { type: String, required: true, trim: true, maxlength: 2000 }
    },
    { timestamps: true }
);

messageSchema.index({ sender: 1, receiver: 1, createdAt: 1 });

const Message = mongoose.model("message", messageSchema);

export default Message;
