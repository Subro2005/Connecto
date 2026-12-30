// ======================================================
// CONNECTO FRONTEND
// All data comes from the backend (see api.js).
// ======================================================

const { UserAPI, PostAPI, StoryAPI, MessageAPI, AuthAPI } = window.ConnectoAPI;

let me = null;
let storyGroups = [];
let recentSearches = [];
let selectedChatUser = null;
let chatUsers = [];
let sharingUrl = "";
let openedStoryUser = null;
let openedStoryIndex = 0;

const $ = (id) => document.getElementById(id);

function el(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
}

function icon(name, style = "solid") {
    return el("i", "fa-" + style + " fa-" + name);
}

function initials(user) {
    return (user?.name || user?.username || "U")
        .split(/\s+/).filter(Boolean).slice(0, 2)
        .map((part) => part[0].toUpperCase()).join("");
}

// Shows the profile photo, or initials if there is none
function fillAvatar(element, user) {
    element.textContent = "";

    if (user?.profileimage) {
        const image = el("img");
        image.src = user.profileimage;
        image.alt = "";
        element.appendChild(image);
    } else {
        element.textContent = initials(user);
    }

    return element;
}

function mediaElement(media, altText) {
    if (media.type === "video") {
        const video = el("video");
        video.src = media.url;
        video.controls = true;
        video.playsInline = true;
        video.preload = "metadata";
        return video;
    }

    const image = el("img");
    image.src = media.url;
    image.alt = altText || "Post";
    return image;
}

// Stops double clicks and shows errors for every server action
async function run(button, action) {
    if (button?.disabled) return;
    if (button) button.disabled = true;

    try {
        await action();
    } catch (error) {
        alert(error.message);
    } finally {
        if (button) button.disabled = false;
    }
}


// ======================================================
// PAGE NAVIGATION
// ======================================================

function showPage(pageName) {
    document.querySelectorAll(".page").forEach((page) => page.classList.add("hidden"));
    document.querySelectorAll("video").forEach((video) => video.pause());
    $(pageName).classList.remove("hidden");

    document.querySelectorAll(".navButton").forEach((b) => b.classList.remove("activeButton"));
    $(pageName + "Button")?.classList.add("activeButton");

    const loaders = { home: loadHome, reels: loadReels, message: loadMessages, profile: loadProfile };
    loaders[pageName]?.().catch((error) => console.error(pageName + " loading error:", error));
}


// ======================================================
// STORIES
// ======================================================

function openStoryCreator() { $("storyModal").classList.remove("hidden"); }
function closeStoryCreator() { $("storyModal").classList.add("hidden"); }
function chooseStoryPhoto() { $("storyInput").click(); }
function updateStoryOverlay() { $("storyOverlayPreview").textContent = $("storyOverlayText").value; }

$("storyInput").addEventListener("change", function () {
    const file = this.files[0];
    if (!file) return;
    $("storyPreviewImage").src = URL.createObjectURL(file);
    $("storyPreviewBox").classList.remove("hidden");
});

function addStory() {
    const file = $("storyInput").files[0];
    if (!file) return alert("Please select a photo.");

    run(document.querySelector("#storyModal .primaryButton"), async () => {
        await StoryAPI.createStory(file, $("storyOverlayText").value, $("storyCaption").value);
        clearStoryForm();
        closeStoryCreator();
        await loadStories();
    });
}

function clearStoryForm() {
    $("storyInput").value = "";
    $("storyOverlayText").value = "";
    $("storyCaption").value = "";
    $("storyOverlayPreview").textContent = "";
    $("storyPreviewBox").classList.add("hidden");
}

async function loadStories() {
    const { data } = await StoryAPI.getStories();
    const groups = new Map();

    // One circle per user, oldest story first
    [...data].reverse().forEach((story) => {
        if (!story.owner || story.media.type !== "image") return;

        if (!groups.has(story.owner._id)) {
            groups.set(story.owner._id, { ...story.owner, stories: [] });
        }

        groups.get(story.owner._id).stories.push(story);
    });

    storyGroups = [...groups.values()];
    displayStories();
}

function storyCircle(group, label) {
    const item = el("div", "storyItem");
    const ring = el("div", "storyRing");
    const circle = el("div", "storyCircle");
    const image = el("img");

    image.src = group.stories[group.stories.length - 1].media.url;
    image.alt = label + " story";
    circle.appendChild(image);
    ring.appendChild(circle);
    ring.onclick = () => openStories(group);
    item.append(ring, el("p", "", label));

    return item;
}

function displayStories() {
    const list = $("storiesList");
    list.innerHTML = "";

    const mine = storyGroups.find((group) => group._id === me?._id);
    let item;

    if (mine) {
        item = storyCircle(mine, "Your Story");
    } else {
        item = el("div", "storyItem");
        const ring = el("div", "storyRing");
        const circle = el("div", "storyCircle yourStoryDefault");
        circle.appendChild(icon("user", "regular"));
        ring.appendChild(circle);
        ring.onclick = openStoryCreator;
        item.append(ring, el("p", "", "Your Story"));
    }

    const wrapper = el("div", "currentStoryWrapper");
    const addButton = el("button", "storyAddBadge");
    addButton.title = "Add story";
    addButton.appendChild(icon("plus"));
    addButton.onclick = openStoryCreator;
    wrapper.append(item.firstChild, addButton);
    item.prepend(wrapper);
    list.appendChild(item);

    storyGroups
        .filter((group) => group._id !== me?._id)
        .forEach((group) => list.appendChild(storyCircle(group, group.username)));
}

function openStories(group) {
    openedStoryUser = group;
    openedStoryIndex = 0;
    showOpenedStory();
}

function showOpenedStory() {
    const story = openedStoryUser.stories[openedStoryIndex];

    $("viewStoryImage").src = story.media.url;
    $("viewStoryOverlay").textContent = story.overlayText || "";
    $("viewStoryCaption").textContent = story.caption || "";
    $("viewerUsername").textContent = openedStoryUser.username;
    $("storyViewer").classList.remove("hidden");
}

$("viewStoryImage").addEventListener("click", () => {
    if (!openedStoryUser) return;

    if (openedStoryIndex < openedStoryUser.stories.length - 1) {
        openedStoryIndex++;
        showOpenedStory();
    } else {
        closeStoryViewer();
    }
});

function closeStoryViewer() {
    $("storyViewer").classList.add("hidden");
    openedStoryUser = null;
}


// ======================================================
// CREATE PHOTO POST / VIDEO REEL
// ======================================================

function clearCreateForm() {
    $("postFile").value = "";
    $("postCaption").value = "";
    $("postPreview").innerHTML = "";
    $("postPreview").classList.add("hidden");
}

function openCreatePost() {
    clearCreateForm();
    $("createPostModal").classList.remove("hidden");
}

function closeCreatePost() {
    $("createPostModal").classList.add("hidden");
    clearCreateForm();
}

function previewPostFile() {
    const file = $("postFile").files[0];
    const preview = $("postPreview");
    preview.innerHTML = "";
    preview.classList.toggle("hidden", !file);
    if (!file) return;

    const type = file.type.startsWith("video/") ? "video" : "image";
    preview.appendChild(mediaElement({ type, url: URL.createObjectURL(file) }));
}

function createPost() {
    const file = $("postFile").files[0];
    const caption = $("postCaption").value.trim();

    if (!file) return alert("Please choose a photo or video.");
    if (file.size > 50 * 1024 * 1024) return alert("The file must be 50 MB or smaller.");

    const button = document.querySelector("#createPostModal .primaryButton");

    run(button, async () => {
        button.textContent = "Uploading...";

        try {
            if (file.type.startsWith("video/")) {
                await PostAPI.createReel(file, caption);
            } else {
                await PostAPI.createPost(file, caption);
            }

            closeCreatePost();
            await Promise.all([loadFeed(), loadProfile()]);
        } finally {
            button.textContent = "Post";
        }
    });
}


// ======================================================
// HOME FEED
// ======================================================

async function loadHome() {
    await Promise.all([loadStories(), loadFeed()]);
}

async function loadFeed() {
    const { data } = await PostAPI.getHomePosts();
    const list = $("postList");
    list.innerHTML = "";
    $("emptyHome").classList.toggle("hidden", data.length > 0);
    data.forEach((post) => list.appendChild(postCard(post)));
}

// Like and save buttons redraw only themselves, so videos keep playing
function likeButton(post, className, iconName, activeClass) {
    const button = el("button", className);
    button.title = "Like";

    const draw = () => {
        button.classList.toggle(activeClass, post.isLiked);
        button.replaceChildren(
            icon(iconName, post.isLiked ? "solid" : "regular"),
            el("span", "count", post.likeCount)
        );
    };

    button.onclick = () => run(button, async () => {
        const { data } = await PostAPI.toggleLike(post._id);
        post.isLiked = data.isLiked;
        post.likeCount = data.likeCount;
        draw();
    });

    draw();
    return button;
}

function saveButton(post, className, withLabel) {
    const button = el("button", className);
    button.title = "Save";

    const draw = () => {
        button.classList.toggle("saved", post.isSaved);
        button.replaceChildren(icon("bookmark", post.isSaved ? "solid" : "regular"));
        if (withLabel) button.appendChild(el("span", "", post.isSaved ? "Saved" : "Save"));
    };

    button.onclick = () => run(button, async () => {
        const { data } = await PostAPI.toggleSave(post._id);
        post.isSaved = data.isSaved;
        draw();
    });

    draw();
    return button;
}

function commentButton(post, className, onClick) {
    const button = el("button", className);
    button.title = "Comments";
    button.append(icon("comment", "regular"), el("span", "count", post.commentCount));
    button.onclick = onClick;
    return button;
}

// Comment list plus input, used by posts and reels
function commentBox(post, countElement, listClass, rowClass) {
    const list = el("div", listClass);
    const row = el("div", rowClass);
    const input = el("input");
    const send = el("button", "", "Post");

    input.type = "text";
    input.placeholder = "Add a comment...";
    send.type = "button";

    const load = async () => {
        const { data } = await PostAPI.getComments(post._id);
        list.innerHTML = "";

        if (!data.length) list.appendChild(el("p", "muted", "No comments yet."));

        data.forEach((comment) => {
            const line = el("p", "comment");
            line.append(el("b", "", (comment.owner?.username || "user") + " "), comment.content);
            list.appendChild(line);
        });

        post.commentCount = data.length;
        countElement.textContent = data.length;
    };

    const submit = () => {
        const text = input.value.trim();
        if (!text) return;

        run(send, async () => {
            await PostAPI.addComment(post._id, text);
            input.value = "";
            await load();
        });
    };

    send.onclick = submit;
    input.onkeydown = (event) => { if (event.key === "Enter") submit(); };
    row.append(input, send);

    return { list, row, load: () => load().catch((error) => alert(error.message)) };
}

function postCard(post) {
    const card = el("article", "post");
    const user = el("div", "postUser");
    user.append(
        fillAvatar(el("div", "smallProfile"), post.owner),
        el("b", "", post.owner?.name || post.owner?.username || "Deleted user")
    );

    const media = el("div", "postMedia");
    post.media.forEach((item) => media.appendChild(mediaElement(item, post.caption)));

    const section = el("div", "commentSection hidden");
    const comments = commentButton(post, "actionButton", () => {
        section.classList.toggle("hidden");
        if (!section.classList.contains("hidden")) box.load();
    });
    const box = commentBox(post, comments.querySelector(".count"), "commentsList", "commentInputRow");
    section.append(box.list, box.row);

    const share = el("button", "actionButton");
    share.title = "Share";
    share.appendChild(icon("paper-plane", "regular"));
    share.onclick = () => openShareMenu(post.media[0].url);

    const actions = el("div", "postActions");
    actions.append(
        likeButton(post, "actionButton", "thumbs-up", "liked"),
        comments,
        share,
        saveButton(post, "actionButton saveButton", false)
    );

    const caption = el("p", "caption");
    caption.append(el("b", "", (post.owner?.username || "") + " "), post.caption || "");

    card.append(user, media, actions, caption, section);
    return card;
}


// ======================================================
// SHARE (uses the public Cloudinary media link)
// ======================================================

function openShareMenu(url) {
    sharingUrl = url;
    $("shareModal").classList.remove("hidden");
}

function closeShareMenu() {
    $("shareModal").classList.add("hidden");
}

function openShareLink(platform, url) {
    const link = encodeURIComponent(url);
    const targets = {
        Facebook: "https://www.facebook.com/sharer/sharer.php?u=" + link,
        WhatsApp: "https://wa.me/?text=" + link,
        X: "https://twitter.com/intent/tweet?url=" + link
    };
    window.open(targets[platform], "_blank", "noopener");
}

async function copyLink(url) {
    try {
        await navigator.clipboard.writeText(url);
        alert("Link copied.");
    } catch (error) {
        prompt("Copy this link:", url);
    }
}

function shareTo(platform) {
    openShareLink(platform, sharingUrl);
    closeShareMenu();
}

function copyPostLink() {
    copyLink(sharingUrl);
    closeShareMenu();
}


// ======================================================
// REELS
// ======================================================

async function loadReels() {
    const { data } = await PostAPI.getReels();
    const list = $("reelsList");
    list.innerHTML = "";
    $("noReelsMessage").classList.toggle("hidden", data.length > 0);
    data.forEach((reel) => list.appendChild(reelCard(reel)));
}

function reelCard(reel) {
    const box = el("article", "reelBox");
    const info = el("div", "reelUploaderInfo");
    const userRow = el("div", "reelUserRow");

    userRow.append(
        fillAvatar(el("div", "reelUserAvatar"), reel.owner),
        el("p", "reelUserName", "@" + (reel.owner?.username || "deleted"))
    );

    if (reel.owner && reel.owner._id !== me?._id) {
        const follow = el("button", "reelFollowButton");
        const draw = () => {
            follow.textContent = reel.owner.isFollowing ? "Following" : "Follow";
            follow.classList.toggle("following", reel.owner.isFollowing);
        };
        follow.onclick = () => run(follow, async () => {
            await toggleFollow(reel.owner);
            draw();
        });
        draw();
        userRow.appendChild(follow);
    }

    info.append(userRow, el("p", "reelCaption", reel.caption || ""));

    const videoWrap = el("div", "reelVideoWrap");
    videoWrap.appendChild(mediaElement(reel.media[0]));

    const closePanels = () => box.querySelectorAll(".reelCommentPanel, .reelShareMenu").forEach((p) => p.remove());

    const comments = commentButton(reel, "reelActionButton", () => {
        const wasOpen = box.querySelector(".reelCommentPanel");
        closePanels();
        if (wasOpen) return;

        const panel = el("div", "reelCommentPanel");
        const header = el("div", "reelCommentHeader");
        const close = el("button");
        close.type = "button";
        close.appendChild(icon("xmark"));
        close.onclick = () => panel.remove();
        header.append(el("b", "", "Comments"), close);

        const content = commentBox(reel, comments.querySelector(".count"), "reelCommentsList", "reelCommentInputRow");
        panel.append(header, content.list, content.row);
        box.appendChild(panel);
        content.load();
    });

    const share = el("button", "reelActionButton");
    share.append(icon("paper-plane", "regular"), el("span", "", "Share"));
    share.onclick = () => {
        const wasOpen = box.querySelector(".reelShareMenu");
        closePanels();
        if (wasOpen) return;

        const menu = el("div", "reelShareMenu");
        const url = reel.media[0].url;

        [["Copy Link", "fa-regular fa-copy"], ["WhatsApp", "fa-brands fa-whatsapp"], ["Facebook", "fa-brands fa-facebook"]]
            .forEach(([label, iconClass]) => {
                const option = el("button");
                option.type = "button";
                option.append(el("i", iconClass), " " + label);
                option.onclick = () => {
                    if (label === "Copy Link") copyLink(url);
                    else openShareLink(label, url);
                    menu.remove();
                };
                menu.appendChild(option);
            });

        box.appendChild(menu);
    };

    const actions = el("div", "reelActions");
    actions.append(
        likeButton(reel, "reelActionButton", "heart", "active"),
        comments,
        share,
        saveButton(reel, "reelActionButton", true)
    );

    box.append(info, videoWrap, actions);
    return box;
}


// ======================================================
// PROFILE
// ======================================================

async function loadMe() {
    const { data } = await UserAPI.getMyProfile();
    me = data;

    $("profileSetupState").classList.add("hidden");
    $("profileCard").classList.remove("hidden");
    $("profileDisplayName").textContent = me.name;
    $("profileDisplayUsername").textContent = "@" + me.username;
    $("profileDisplayBio").textContent = me.bio || "No bio added yet.";
    $("followersCount").textContent = me.followers.length;
    $("followingCount").textContent = me.following.length;
    fillAvatar($("profilePhoto"), me);
}

function fillGrid(container, posts) {
    container.innerHTML = "";

    posts.forEach((post) => {
        const item = el("div", "profilePostItem");
        item.appendChild(mediaElement(post.media[0], post.caption));
        container.appendChild(item);
    });
}

async function loadProfile() {
    await loadMe();

    const [mine, saved] = await Promise.all([PostAPI.getUserPosts(me._id), PostAPI.getSavedPosts()]);

    $("postsCount").textContent = mine.data.length;
    fillGrid($("profilePosts"), mine.data);
    fillGrid($("savedPosts"), saved.data);
    $("noSavedMessage").classList.toggle(
        "hidden",
        saved.data.length > 0 || $("savedPosts").classList.contains("hidden")
    );
}

function selectProfileTab(saved) {
    $("profilePosts").classList.toggle("hidden", saved);
    $("savedPosts").classList.toggle("hidden", !saved);
    $("profilePostsTab").classList.toggle("activeProfileTab", !saved);
    $("savedTab").classList.toggle("activeProfileTab", saved);
    $("noSavedMessage").classList.toggle("hidden", !saved || $("savedPosts").children.length > 0);
}

function showProfilePosts() { selectProfileTab(false); }
function showSavedPosts() { selectProfileTab(true); }

function openProfileImagePicker() { $("profileImageInput").click(); }

$("profileImageInput").addEventListener("change", function () {
    const file = this.files[0];
    if (!file) return;

    run(null, async () => {
        await UserAPI.updateProfileImage(file);
        this.value = "";
        await loadMe();
    });
});

function openCreateAccount() {
    $("createAccountBio").value = me?.bio || "";
    $("createAccountBioCount").textContent = $("createAccountBio").value.length + "/160";
    $("createAccountBioError").textContent = "";
    $("createAccountModal").classList.remove("hidden");
}

function closeCreateAccount() { $("createAccountModal").classList.add("hidden"); }

$("createAccountBio").addEventListener("input", function () {
    $("createAccountBioCount").textContent = this.value.length + "/160";
});

function createProfileAccount() {
    run(document.querySelector(".createAccountSubmit"), async () => {
        await UserAPI.updateMyProfile({ bio: $("createAccountBio").value });
        closeCreateAccount();
        await loadMe();
    });
}

function openEditProfile() {
    $("editProfileName").value = me?.name || "";
    $("editProfileBio").value = me?.bio || "";
    $("editProfileModal").classList.remove("hidden");
}

function closeEditProfile() { $("editProfileModal").classList.add("hidden"); }

function saveProfileChanges() {
    const name = $("editProfileName").value.trim();
    const bio = $("editProfileBio").value.trim();
    if (!name) return alert("Name cannot be empty.");

    run(document.querySelector("#editProfileModal .primaryButton"), async () => {
        await UserAPI.updateMyProfile({ name, bio });
        closeEditProfile();
        await loadMe();
    });
}


// ======================================================
// FOLLOW
// ======================================================

async function toggleFollow(user) {
    if (user.isFollowing) await UserAPI.unfollowUser(user._id);
    else await UserAPI.followUser(user._id);

    user.isFollowing = !user.isFollowing;
    await loadMe();
}


// ======================================================
// MESSAGES
// ======================================================

async function loadMessages() {
    const { data } = await MessageAPI.getChatUsers();
    chatUsers = data;
    renderMessageUsers();
    await loadConversation();
}

function userSummary(user, textClass) {
    const text = el("span", textClass);
    text.append(el("b", "", user.name), el("span", "", "@" + user.username));
    return [fillAvatar(el("span", "messageAvatar"), user), text];
}

function renderMessageUsers() {
    const list = $("messageUsers");
    list.innerHTML = "";
    $("noFollowedUsers").classList.toggle("hidden", chatUsers.length > 0);

    chatUsers.forEach((user) => {
        const button = el("button", "messageUserButton");
        button.classList.toggle("activeChatUser", selectedChatUser?._id === user._id);
        button.append(...userSummary(user, "messageUserText"));
        button.onclick = () => openChat(user);
        list.appendChild(button);
    });
}

function openChat(user) {
    selectedChatUser = user;
    $("chatHeader").textContent = user.name;
    $("chatMessages").innerHTML = "";
    renderMessageUsers();
    loadConversation().catch((error) => alert(error.message));
}

async function loadConversation() {
    if (!selectedChatUser) return;

    const userId = selectedChatUser._id;
    const { data } = await MessageAPI.getConversation(userId);
    if (selectedChatUser._id !== userId) return;

    const box = $("chatMessages");
    const lastId = data.length ? data[data.length - 1]._id : "none";
    if (box.dataset.last === userId + lastId && box.children.length) return;
    box.dataset.last = userId + lastId;
    box.innerHTML = "";

    if (!data.length) {
        box.appendChild(el("p", "muted", "No messages yet. Start the conversation."));
        return;
    }

    data.forEach((message) => {
        const mine = message.sender === me._id;
        box.appendChild(el("p", mine ? "sentMessage" : "receivedMessage", message.text));
    });

    box.scrollTop = box.scrollHeight;
}

function sendMessage() {
    if (!selectedChatUser) return alert("Select a user first.");

    const input = $("messageInput");
    const text = input.value.trim();
    if (!text) return;

    run(document.querySelector(".messageInputArea button"), async () => {
        await MessageAPI.sendMessage(selectedChatUser._id, text);
        input.value = "";
        await loadConversation();
    });
}

// Check for new messages every 5 seconds while the chat is open
setInterval(() => {
    if (!document.hidden && !$("message").classList.contains("hidden")) {
        loadConversation().catch((error) => console.error(error));
    }
}, 5000);


// ======================================================
// SEARCH
// ======================================================

function searchUsers() {
    const query = $("searchInput").value.trim();
    const results = $("searchResults");
    results.innerHTML = "";
    if (!query) return;

    run(document.querySelector(".simpleSearchBar button"), async () => {
        const { data } = await UserAPI.searchUsers(query);
        results.innerHTML = "";

        if (!data.length) {
            results.appendChild(el("p", "muted", "No Connecto account found."));
            return;
        }

        data.forEach((user) => results.appendChild(searchResult(user)));
    });
}

function searchResult(user) {
    const result = el("div", "searchUser");
    const info = el("div", "searchUserInfo");
    const follow = el("button", "", user.isFollowing ? "Following" : "Follow");

    info.append(...userSummary(user, "searchUserText"));
    info.onclick = () => openUserProfile(user);
    follow.onclick = () => run(follow, async () => {
        await toggleFollow(user);
        follow.textContent = user.isFollowing ? "Following" : "Follow";
    });

    result.append(info, follow);
    return result;
}

function openUserProfile(user) {
    recentSearches = [user, ...recentSearches.filter((u) => u._id !== user._id)].slice(0, 8);
    renderRecentSearches();

    const preview = el("div", "userProfilePreview");
    const top = el("div", "userProfilePreviewTop");
    const text = el("div");
    text.append(el("h2", "", user.name), el("p", "", "@" + user.username));
    top.append(fillAvatar(el("span", "messageAvatar"), user), text);
    preview.append(top, el("p", "", user.bio || ""));
    $("searchResults").replaceChildren(preview);
}

function renderRecentSearches() {
    const list = $("recentSearchList");
    list.innerHTML = "";
    $("noRecentSearch").classList.toggle("hidden", recentSearches.length > 0);

    recentSearches.forEach((user) => {
        const item = el("div", "recentSearchItem");
        item.append(...userSummary(user, "searchUserText"));
        item.onclick = () => openUserProfile(user);
        list.appendChild(item);
    });
}

function clearRecentSearches() {
    recentSearches = [];
    renderRecentSearches();
}


// ======================================================
// LOGOUT AND START
// ======================================================

async function logoutUser() {
    try {
        await AuthAPI.logout();
        window.location.href = "login.html";
    } catch (error) {
        alert(error.message || "Logout failed. Please try again.");
    }
}

// Load the user first: the other views need to know who is logged in.
// If not logged in, api.js sends the browser to login.html.
loadMe()
    .then(loadHome)
    .catch((error) => {
        console.error("Loading error:", error);
        alert(error.message);
    });


// ======================================================
// REELS — one mouse-wheel gesture moves exactly one reel.
// This changes only Reel scrolling behavior.
// ======================================================
(function setupOneScrollOneReel() {
    const reelsList = document.getElementById("reelsList");

    if (!reelsList || reelsList.dataset.oneScrollSnapReady === "true") {
        return;
    }

    reelsList.dataset.oneScrollSnapReady = "true";

    let reelScrollLocked = false;

    reelsList.addEventListener("wheel", function (event) {
        const reelBoxes = Array.from(reelsList.querySelectorAll(".reelBox"));

        if (reelBoxes.length <= 1 || Math.abs(event.deltaY) < 4) {
            return;
        }

        event.preventDefault();

        if (reelScrollLocked) {
            return;
        }

        const currentScrollTop = reelsList.scrollTop;
        let currentIndex = 0;
        let smallestDistance = Infinity;

        reelBoxes.forEach(function (reelBox, index) {
            const distance = Math.abs(reelBox.offsetTop - currentScrollTop);

            if (distance < smallestDistance) {
                smallestDistance = distance;
                currentIndex = index;
            }
        });

        const direction = event.deltaY > 0 ? 1 : -1;
        const nextIndex = Math.max(
            0,
            Math.min(reelBoxes.length - 1, currentIndex + direction)
        );

        if (nextIndex === currentIndex) {
            return;
        }

        reelScrollLocked = true;

        reelsList.scrollTo({
            top: reelBoxes[nextIndex].offsetTop,
            behavior: "smooth"
        });

        window.setTimeout(function () {
            reelScrollLocked = false;
        }, 650);
    }, { passive: false });
})();
