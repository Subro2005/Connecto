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

export default upload;
