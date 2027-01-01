// ======================================================
// CONNECTO BACKEND API
// ======================================================

// Wrapped so that only window.ConnectoAPI is global
(function () {

// Use the same host name as the page (localhost or 127.0.0.1).
// If they differ, the browser does not send the login cookies.
// For a deployed site, set window.CONNECTO_API_URL before this file.
const API_BASE_URL =
    window.CONNECTO_API_URL ||
    "http://" + (window.location.hostname || "localhost") + ":7000/api/v1";

let refreshPromise = null;

async function sendRequest(endpoint, { method = "GET", body = null } = {}) {
    const options = { method, credentials: "include", headers: {} };

    if (body instanceof FormData) {
        options.body = body;
    } else if (body !== null) {
        options.headers["Content-Type"] = "application/json";
        options.body = JSON.stringify(body);
    }

    try {
        return await fetch(API_BASE_URL + endpoint, options);
    } catch (error) {
        throw new Error("Cannot connect to Connecto backend. Make sure it is running on port 7000.");
    }
}

// One shared refresh, so parallel requests do not invalidate each other
function refreshSession() {
    refreshPromise = refreshPromise || sendRequest("/user/refresh-token", { method: "POST" })
        .then((response) => response.ok)
        .finally(() => { refreshPromise = null; });

    return refreshPromise;
}

async function apiRequest(endpoint, options = {}) {
    const isPublic = /^\/user\/(login|register|forgot-password|reset-password)/.test(endpoint);
    let response = await sendRequest(endpoint, options);

    if (response.status === 401 && !isPublic) {
        if (await refreshSession()) {
            response = await sendRequest(endpoint, options);
        }

        if (response.status === 401) {
            window.location.href = "login.html";
        }
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.message || "Something went wrong. Please try again.");
    }

    return data;
}

const get = (url) => apiRequest(url);
const post = (url, body = null) => apiRequest(url, { method: "POST", body });
const patch = (url, body) => apiRequest(url, { method: "PATCH", body });

function formData(fields) {
    const data = new FormData();
    Object.entries(fields).forEach(([key, value]) => data.append(key, value));
    return data;
}

const AuthAPI = {
    login: (identifier, password, rememberMe) => post("/user/login", { identifier, password, rememberMe }),
    register: (data) => post("/user/register", data),
    logout: () => post("/user/logout"),
    forgotPassword: (email) => post("/user/forgot-password", { email }),
    resetPassword: (token, newPassword) => post("/user/reset-password/" + encodeURIComponent(token), { newPassword })
};

const UserAPI = {
    getMyProfile: () => get("/user/me"),
    updateMyProfile: (changes) => patch("/user/change-profile", changes),
    updateProfileImage: (file) => patch("/user/profile-image", formData({ profileImage: file })),
    updateCoverImage: (file) => patch("/user/cover-image", formData({ coverImage: file })),
    searchUsers: (query) => get("/search/users?query=" + encodeURIComponent(query)),
    followUser: (id) => post("/user/follow/" + id),
    unfollowUser: (id) => apiRequest("/user/unfollow/" + id, { method: "DELETE" })
};

const PostAPI = {
    getHomePosts: () => get("/post/feed"),
    getUserPosts: (userId) => get("/post/user/" + userId),
    getSavedPosts: () => get("/post/saved"),
    getReels: () => get("/reels/random"),
    createPost: (file, caption) => post("/post/create-post", formData({ images: file, caption })),
    createReel: (file, caption) => post("/reels/create-reel", formData({ video: file, caption })),
    toggleLike: (id) => post("/post/like/" + id),
    toggleSave: (id) => post("/post/save/" + id),
    deletePost: (id) => apiRequest("/post/delete/" + id, { method: "DELETE" }),
    addComment: (id, content, parentId) => post("/comment/" + id, { content, parentId }),
    toggleCommentLike: (commentId) => post("/comment/like/" + commentId),
    getComments: (id) => get("/comment/" + id)
};

const StoryAPI = {
    getStories: () => get("/story/stories"),
    createStory: ({ media, music, ...fields }) =>
        post("/story/create-story", formData(music ? { ...fields, media, music } : { ...fields, media })),
    remove: (id) => apiRequest("/story/delete-story/" + id, { method: "DELETE" }),
    toggleLike: (id) => post("/story/like/" + id),
    reply: (id, text) => post("/story/reply/" + id, { text })
};

const MessageAPI = {
    getChatUsers: () => get("/message/users"),
    getConversation: (userId) => get("/message/" + userId),
    sendMessage: (userId, text) => post("/message/" + userId, { text })
};

window.ConnectoAPI = { API_BASE_URL, apiRequest, AuthAPI, UserAPI, PostAPI, StoryAPI, MessageAPI };

})();
