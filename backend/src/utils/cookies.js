const HOUR = 60 * 60 * 1000;

const cookieOptions = () => ({
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    // Set COOKIE_SAMESITE=none if frontend and backend are on different domains (needs HTTPS)
    sameSite: process.env.COOKIE_SAMESITE || "lax"
});

// remember = false gives cookies that end when the browser is closed
const setAuthCookies = (res, accessToken, refreshToken, remember) => {
    const options = cookieOptions();

    res.cookie("accessToken", accessToken, remember ? { ...options, maxAge: HOUR } : options);
    res.cookie("refreshToken", refreshToken, remember ? { ...options, maxAge: 7 * 24 * HOUR } : options);
};

export { cookieOptions, setAuthCookies };
