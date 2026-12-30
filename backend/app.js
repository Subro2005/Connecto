import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import { errorHandler } from "./src/middlewares/errorhandler.js";
import postRouter from "./src/routes/post.routes.js";
import userRouter from "./src/routes/user.routes.js";
import reelsRouter from "./src/routes/reels.routes.js";
import storyRouter from "./src/routes/story.routes.js";
import commentRouter from "./src/routes/comment.routes.js";
import searchRouter from "./src/routes/search.routes.js";
import messageRouter from "./src/routes/message.routes.js";

const app = express();

const allowedOrigins = [
    "http://localhost:5500",
    "http://127.0.0.1:5500"
];

if (process.env.FRONTEND_URL) {
    allowedOrigins.push(new URL(process.env.FRONTEND_URL).origin);
}

// CORS must come first so that error responses also carry CORS headers
app.use(cors({ origin: allowedOrigins, credentials: true }));

app.get("/test", (req, res) => {
    res.send("Connecto backend is working!");
});

app.use(express.json());
app.use(cookieParser());

// Express 5 leaves req.body undefined when a request has no body
app.use((req, res, next) => {
    req.body ??= {};
    next();
});

app.use("/api/v1/user", userRouter);
app.use("/api/v1/post", postRouter);
app.use("/api/v1/reels", reelsRouter);
app.use("/api/v1/story", storyRouter);
app.use("/api/v1/comment", commentRouter);
app.use("/api/v1/search", searchRouter);
app.use("/api/v1/message", messageRouter);

app.use((req, res) => {
    res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
});

app.use(errorHandler);

export default app;
