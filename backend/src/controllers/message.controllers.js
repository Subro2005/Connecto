import mongoose from "mongoose";
import Message from "../models/message.models.js";
import User from "../models/user.models.js";
import { Apierror } from "../utils/Apierror.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asynchandler.js";

const findOtherUser = async (userId, me) => {
    if (!mongoose.Types.ObjectId.isValid(userId) || userId === String(me)) {
        throw new Apierror(400, "Invalid user ID");
    }

    if (!(await User.exists({ _id: userId }))) {
        throw new Apierror(404, "User not found");
    }
};

// People I follow, plus people I have exchanged messages with
const getChatUsers = asyncHandler(async (req, res) => {
    const senders = await Message.distinct("sender", { receiver: req.user._id });
    const receivers = await Message.distinct("receiver", { sender: req.user._id });

    const users = await User.find({
        _id: { $in: [...req.user.following, ...senders, ...receivers] }
    }).select("name username profileimage");

    return res.status(200).json(new ApiResponse(200, users, "Chat users fetched"));
});

const getConversation = asyncHandler(async (req, res) => {
    const me = req.user._id;
    const { userId } = req.params;

    await findOtherUser(userId, me);

    const messages = await Message.find({
        $or: [
            { sender: me, receiver: userId },
            { sender: userId, receiver: me }
        ]
    }).sort({ createdAt: -1 }).limit(200);

    return res.status(200).json(new ApiResponse(200, messages.reverse(), "Messages fetched"));
});

const sendMessage = asyncHandler(async (req, res) => {
    const me = req.user._id;
    const { userId } = req.params;
    const text = typeof req.body.text === "string" ? req.body.text.trim() : "";

    await findOtherUser(userId, me);

    if (!text) {
        throw new Apierror(400, "Message cannot be empty");
    }

    const follows = req.user.following.some((id) => String(id) === userId);

    if (!follows && !(await Message.exists({ sender: userId, receiver: me }))) {
        throw new Apierror(403, "Follow this user before sending a message");
    }

    const message = await Message.create({ sender: me, receiver: userId, text });

    return res.status(201).json(new ApiResponse(201, message, "Message sent"));
});

export { getChatUsers, getConversation, sendMessage };
