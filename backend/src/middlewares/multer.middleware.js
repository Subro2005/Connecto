
import multer from "multer";

const upload = multer({
    dest: "public/temp",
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
            cb(new Error("Only images and videos are allowed"), false);
        }
    }
});

export default upload;
