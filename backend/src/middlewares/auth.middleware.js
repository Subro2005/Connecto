import jwt from "jsonwebtoken";
import { Apierror } from "../utils/Apierror.js";
import { asyncHandler } from "../utils/asynchandler.js";
import User from "../models/user.models.js";
import { basename } from "node:path";

const verifyJWT = asyncHandler(async (req, res, next) => {

    const token = req.cookies?.accessToken;

    if (!token) {
        throw new Apierror(401, "Unauthorized request");
    }

    const decoded = jwt.verify(
        token,
        process.env.ACCESS_TOKEN_SECRET
    );

    const user = await User.findById(decoded?.id)
        .select("-password -refreshToken");

    if (!user) {
        throw new Apierror(401, "Invalid access token");
    }

    req.user = user;

    next();
});

export { verifyJWT };

 