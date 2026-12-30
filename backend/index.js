import "dotenv/config";
import mongoose from "mongoose";
import app from "./app.js";

const PORT = process.env.PORT || 7000;

const missing = ["MONGODB_URI", "ACCESS_TOKEN_SECRET", "REFRESH_TOKEN_SECRET"]
    .filter((name) => !process.env[name]);

if (missing.length) {
    console.log(`Missing values in backend/.env: ${missing.join(", ")}`);
    process.exit(1);
}

mongoose.connect(process.env.MONGODB_URI)
    .then(() => {
        console.log("DATABASE CONNECTED");

        app.listen(PORT, () => {
            console.log(`SERVER RUNNING AT PORT: ${PORT}`);
        });
    })
    .catch((error) => {
        console.log("DATABASE CONNECTION FAILED", error);
        process.exit(1);
    });
