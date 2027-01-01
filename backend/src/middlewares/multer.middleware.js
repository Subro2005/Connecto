import multer from "multer";
import os from "node:os";
import { Apierror } from "../utils/Apierror.js";

const upload = multer({
    // Outside the project, so Live Server does not reload the page on upload
    dest: os.tmpdir(),
    limits: {
        fileSize: 50 * 1024 * 1024
    },
    fileFilter: (req, file, cb) => {
        if (
            file.mimetype.startsWith("image/") ||
            file.mimetype.startsWith("video/")
        ) {
            cb(null, true);
        } else {
            cb(new Apierror(400, "Only images and videos are allowed"), false);
        }
    }
});

// Stories also accept one optional audio file in the "music" field
const storyUpload = multer({
    dest: os.tmpdir(),
    limits: {
        fileSize: 50 * 1024 * 1024
    },
    fileFilter: (req, file, cb) => {
        const allowed = file.fieldname === "music"
            ? file.mimetype.startsWith("audio/")
            : file.mimetype.startsWith("image/") || file.mimetype.startsWith("video/");

        cb(allowed ? null : new Apierror(400, "Choose a photo or video, and an audio file for music"), allowed);
    }
}).fields([
    { name: "media", maxCount: 1 },
    { name: "music", maxCount: 1 }
]);

export { storyUpload };
export default upload;
