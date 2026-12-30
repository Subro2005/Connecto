const errorHandler = (err, req, res, next) => {
    let statusCode = err.statusCode || err.status || 500;
    let message = err.message || "Something went wrong";

    if (err.name === "CastError") {
        statusCode = 400;
        message = "Invalid ID";
    } else if (err.name === "ValidationError" || err.name === "MulterError") {
        statusCode = 400;
    } else if (err.code === 11000) {
        statusCode = 409;
        message = "That value already exists";
    }

    if (statusCode >= 500) {
        console.error(err);
        message = "Something went wrong on the server";
    }

    return res.status(statusCode).json({ success: false, message });
};

export { errorHandler };
