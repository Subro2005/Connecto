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


const app = express();

app.get("/test", (req, res) => {
    res.send("Connecto backend is working!");
});

app.use(express.json());
app.use(cookieParser());

app.use(
  cors({
    origin: "http://127.0.0.1:5500",
    credentials: true,
  }),
);



app.use("/api/v1/user",userRouter);
app.use("/api/v1/post",postRouter );
app.use("/api/v1/reels",reelsRouter);
app.use("/api/v1/story",storyRouter);
app.use("/api/v1/comment",commentRouter);
app.use("/api/v1/search",searchRouter);

app.use(errorHandler);

export default app;
