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

// Drawn icons for Like, Comment, Share and Save
const ICON_PATHS = {
    heart: "M12 20.5s-8.5-5-8.5-11.3A4.6 4.6 0 0 1 12 6.6a4.6 4.6 0 0 1 8.5 2.6c0 6.3-8.5 11.3-8.5 11.3z",
    comment: "M20.5 11.6a8.4 8.4 0 0 1-12.3 7.5L3.5 20.5l1.5-4.6a8.4 8.4 0 1 1 15.5-4.3z",
    "paper-plane": "M21.5 2.5 2.5 9.8l7.8 3.9 3.9 7.8zM10.3 13.7 21.5 2.5",
    bookmark: "M6 3.5h12v17l-6-4.6-6 4.6z"
};

function icon(name, style = "solid") {
    if (!ICON_PATHS[name]) return el("i", "fa-" + style + " fa-" + name);

    const element = el("i", "uiIcon" + (style === "solid" && name !== "paper-plane" && name !== "comment" ? " uiIconFilled" : ""));
    element.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICON_PATHS[name] + '"/></svg>';
    return element;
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

const PHOTO_SECONDS = 7;
const MAX_VIDEO_SECONDS = 30;

let storyStep = 1;
let storyFile = null;
let storyTextPosition = { x: 50, y: 50 };

// Sizes the stage to the photo/video, so text keeps the same place on every screen
function fitStage(box, stage, media) {
    const width = media.videoWidth || media.naturalWidth;
    const height = media.videoHeight || media.naturalHeight;
    if (!width || !height || !box.clientWidth) return;

    const scale = Math.min(box.clientWidth / width, box.clientHeight / height);
    stage.style.width = width * scale + "px";
    stage.style.height = height * scale + "px";
    stage.style.fontSize = Math.max(14, width * scale * 0.065) + "px";
}

function placeText(element, x, y) {
    element.style.left = x + "%";
    element.style.top = y + "%";
}

function fitPreview() {
    const media = storyFile?.type.startsWith("video/") ? $("storyPreviewVideo") : $("storyPreviewImage");
    fitStage($("storyPreviewBox"), $("storyPreviewStage"), media);
}

$("storyPreviewImage").addEventListener("load", fitPreview);
$("storyPreviewVideo").addEventListener("loadedmetadata", () => {
    if ($("storyPreviewVideo").duration > MAX_VIDEO_SECONDS + 1) {
        alert("Story videos can be up to " + MAX_VIDEO_SECONDS + " seconds.");
        clearStoryForm();
        return;
    }
    fitPreview();
});

function openStoryCreator() {
    clearStoryForm();
    $("storyModal").classList.remove("hidden");
}

function closeStoryCreator() {
    $("storyModal").classList.add("hidden");
    clearStoryForm();
}

function chooseStoryPhoto() { $("storyInput").click(); }
function updateStoryOverlay() { $("storyOverlayPreview").textContent = $("storyOverlayText").value; }

function showStoryStep(step) {
    storyStep = step;

    const labels = ["Step 1 of 3: choose a photo or video", "Step 2 of 3: music", "Step 3 of 3: text"];
    $("storyStepLabel").textContent = labels[step - 1];
    document.querySelectorAll(".storyStep").forEach((part) =>
        part.classList.toggle("hidden", Number(part.dataset.step) !== step));
    $("storyChoose").classList.toggle("hidden", step !== 1);
    $("storyBack").classList.toggle("hidden", step === 1);
    $("storyNext").textContent = step === 3 ? "Upload" : "Next";
}

function nextStoryStep() {
    if (!storyFile) return alert("Please select a photo or video.");
    if (storyStep < 3) return showStoryStep(storyStep + 1);
    addStory();
}

$("storyInput").addEventListener("change", function () {
    const file = this.files[0];
    if (!file) return;

    if (file.size > 50 * 1024 * 1024) {
        this.value = "";
        return alert("The file must be 50 MB or smaller.");
    }

    storyFile = file;
    const isVideo = file.type.startsWith("video/");
    const media = isVideo ? $("storyPreviewVideo") : $("storyPreviewImage");

    $("storyPreviewImage").classList.toggle("hidden", isVideo);
    $("storyPreviewVideo").classList.toggle("hidden", !isVideo);
    $("storyPreviewBox").classList.remove("hidden");
    media.src = URL.createObjectURL(file);
    if (isVideo) media.play().catch(() => {});
});

$("storyMusic").addEventListener("change", function () {
    const file = this.files[0];
    const preview = $("storyMusicPreview");

    preview.classList.toggle("hidden", !file);
    if (file) preview.src = URL.createObjectURL(file);
    else preview.removeAttribute("src");
});

// Drag the story text to move it
(function setupMovableText() {
    const text = $("storyOverlayPreview");

    const move = (event) => {
        const rect = $("storyPreviewStage").getBoundingClientRect();
        const clamp = (value) => Math.min(95, Math.max(5, value));
        storyTextPosition = {
            x: clamp((event.clientX - rect.left) / rect.width * 100),
            y: clamp((event.clientY - rect.top) / rect.height * 100)
        };
        placeText(text, storyTextPosition.x, storyTextPosition.y);
    };

    text.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        text.setPointerCapture(event.pointerId);
    });
    text.addEventListener("pointermove", (event) => {
        if (text.hasPointerCapture(event.pointerId)) move(event);
    });
})();

function addStory() {
    const button = $("storyNext");

    run(button, async () => {
        button.textContent = "Uploading...";

        try {
            await StoryAPI.createStory({
                media: storyFile,
                music: $("storyMusic").files[0],
                overlayText: $("storyOverlayText").value,
                textX: storyTextPosition.x,
                textY: storyTextPosition.y
            });
            closeStoryCreator();
            await loadStories();
        } finally {
            button.textContent = storyStep === 3 ? "Upload" : "Next";
        }
    });
}

function clearStoryForm() {
    storyFile = null;
    storyTextPosition = { x: 50, y: 50 };
    ["storyInput", "storyMusic", "storyOverlayText"].forEach((id) => { $(id).value = ""; });
    ["storyPreviewImage", "storyPreviewVideo", "storyMusicPreview"].forEach((id) => {
        $(id).pause?.();
        $(id).removeAttribute("src");
        $(id).classList.add("hidden");
    });
    $("storyOverlayPreview").textContent = "";
    placeText($("storyOverlayPreview"), 50, 50);
    $("storyPreviewBox").classList.add("hidden");
    showStoryStep(1);
}

async function loadStories() {
    const { data } = await StoryAPI.getStories();
    const groups = new Map();

    // One circle per user, oldest story first
    [...data].reverse().forEach((story) => {
        if (!story.owner) return;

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
    const latest = group.stories[group.stories.length - 1].media;

    if (latest.type === "video") {
        const video = el("video");
        video.src = latest.url;
        video.muted = true;
        video.preload = "metadata";
        circle.appendChild(video);
    } else {
        const image = el("img");
        image.src = latest.url;
        image.alt = label + " story";
        circle.appendChild(image);
    }

    ring.appendChild(circle);
    ring.onclick = () => openStories(group);
    item.append(ring, el("p", "", label));

    return item;
}

// My circle always shows my profile picture
function myStoryCircle() {
    const mine = storyGroups.find((group) => group._id === me?._id);
    const item = el("div", "storyItem");
    const wrapper = el("div", "currentStoryWrapper");
    const ring = el("div", mine ? "storyRing" : "storyRing noStory");
    const circle = el("div", "storyCircle yourStoryDefault");
    const addButton = el("button", "storyAddBadge");

    fillAvatar(circle, me);
    ring.appendChild(circle);
    ring.onclick = mine ? () => openStories(mine) : openStoryCreator;
    addButton.title = "Add story";
    addButton.appendChild(icon("plus"));
    addButton.onclick = openStoryCreator;
    wrapper.append(ring, addButton);
    item.append(wrapper, el("p", "", "Your Story"));

    return item;
}

function displayStories() {
    const list = $("storiesList");
    list.innerHTML = "";
    list.appendChild(myStoryCircle());

    storyGroups
        .filter((group) => group._id !== me?._id)
        .forEach((group) => list.appendChild(storyCircle(group, group.username)));
}


// ---------------- Story viewer ----------------

const storyMusic = new Audio();
let storyTimer = null;
let storyElapsed = 0;
let storyLastTick = 0;
let storyPaused = false;
let storyMuted = false;

function timeAgo(date) {
    const minutes = Math.max(1, Math.floor((Date.now() - new Date(date)) / 60000));
    return minutes < 60 ? minutes + "m" : Math.floor(minutes / 60) + "h";
}

function drawStoryControls() {
    $("storyMuteButton").replaceChildren(icon(storyMuted ? "volume-xmark" : "volume-high"));
    $("storyMuteButton").title = storyMuted ? "Turn sound on" : "Turn sound off";
    $("storyPauseButton").replaceChildren(icon(storyPaused ? "play" : "pause"));
    $("storyPauseButton").title = storyPaused ? "Play" : "Pause";

    const story = currentStory();
    storyMusic.muted = storyMuted;
    $("viewStoryVideo").muted = storyMuted || Boolean(story?.music?.url);
}

// The story waits while paused, while replying, or while a menu is open
function storyHeld() {
    return storyPaused
        || document.activeElement === $("storyReplyInput")
        || $("storyReplyInput").value !== ""
        || !$("actionMenu").classList.contains("hidden")
        || !$("shareModal").classList.contains("hidden");
}

function openStories(group) {
    openedStoryUser = group;
    openedStoryIndex = 0;
    $("storyViewer").classList.remove("hidden");
    document.querySelectorAll("#postList video").forEach((video) => video.pause());
    showOpenedStory();
}

function currentStory() {
    return openedStoryUser?.stories[openedStoryIndex];
}

function currentStoryMedia() {
    return currentStory().media.type === "video" ? $("viewStoryVideo") : $("viewStoryImage");
}

function fitViewer() {
    if (openedStoryUser) fitStage($("viewerMedia"), $("viewerStage"), currentStoryMedia());
}

$("viewStoryImage").addEventListener("load", fitViewer);
$("viewStoryVideo").addEventListener("loadedmetadata", fitViewer);
window.addEventListener("resize", () => { fitViewer(); fitPreview(); });

function playStoryMedia() {
    const story = currentStory();
    const video = $("viewStoryVideo");

    if (story.media.type === "video") {
        video.play().catch(() => {
            // The browser blocked sound: play silently and show it on the button
            if (!story.music?.url) {
                storyMuted = true;
                drawStoryControls();
            }
            video.muted = true;
            video.play().catch(() => {});
        });
    }
    if (story.music?.url) storyMusic.play().catch(() => {});
}

function stopStory() {
    cancelAnimationFrame(storyTimer);
    $("viewStoryVideo").pause();
    storyMusic.pause();
}

function showOpenedStory() {
    stopStory();

    const story = currentStory();
    const isVideo = story.media.type === "video";
    const own = openedStoryUser._id === me._id;
    const video = $("viewStoryVideo");

    $("viewStoryImage").classList.toggle("hidden", isVideo);
    video.classList.toggle("hidden", !isVideo);

    if (isVideo) {
        video.src = story.media.url;
    } else {
        video.removeAttribute("src");
        $("viewStoryImage").src = story.media.url;
    }

    if (story.music?.url) storyMusic.src = story.music.url;
    else storyMusic.removeAttribute("src");

    $("viewStoryOverlay").textContent = story.overlayText || "";
    placeText($("viewStoryOverlay"), story.textX ?? 50, story.textY ?? 50);
    $("viewStoryCaption").textContent = story.caption || "";
    $("viewerUsername").textContent = openedStoryUser.username;
    fillAvatar($("viewerAvatar"), openedStoryUser);
    fitViewer();

    $("storyReplyInput").value = "";
    $("storyReplyInput").placeholder = "Reply to " + openedStoryUser.username + "...";
    $("storyReplyForm").classList.toggle("hidden", own);
    $("storyOwnNote").classList.toggle("hidden", !own);
    $("storyToast").classList.add("hidden");
    $("viewerTime").textContent = timeAgo(story.createdAt);
    $("viewerMusicLabel").classList.toggle("hidden", !story.music?.url);
    $("storyShareButton").replaceChildren(icon("paper-plane", "regular"));
    storyPaused = false;
    drawStoryControls();
    drawStoryLike();

    $("viewerProgress").replaceChildren(...openedStoryUser.stories.map((_, index) => {
        const bar = el("div", "progressSegment");
        const fill = el("div", "progressFill");
        fill.style.width = index < openedStoryIndex ? "100%" : "0%";
        bar.appendChild(fill);
        return bar;
    }));

    storyElapsed = 0;
    storyLastTick = performance.now();
    playStoryMedia();
    storyTimer = requestAnimationFrame(tickStory);
}

function tickStory(now) {
    const video = $("viewStoryVideo");
    const isVideo = currentStory().media.type === "video";
    const step = Math.min(Math.max(now - storyLastTick, 0), 100) / 1000;
    let progress;

    storyLastTick = now;

    if (storyHeld()) {
        video.pause();
        storyMusic.pause();
    } else {
        if ((isVideo && video.paused && !video.ended) || (currentStory().music?.url && storyMusic.paused && !storyMusic.ended)) {
            playStoryMedia();
        }
        storyElapsed += step;
    }

    if (isVideo && !video.error) {
        const length = Math.min(video.duration || MAX_VIDEO_SECONDS, MAX_VIDEO_SECONDS);
        progress = video.ended ? 1 : video.currentTime / length;
    } else {
        progress = storyElapsed / PHOTO_SECONDS;
    }

    const fill = $("viewerProgress").children[openedStoryIndex]?.firstChild;
    if (fill) fill.style.width = Math.min(progress, 1) * 100 + "%";

    if (progress >= 1) return nextStory();
    storyTimer = requestAnimationFrame(tickStory);
}

function nextStory() {
    if (openedStoryIndex < openedStoryUser.stories.length - 1) {
        openedStoryIndex++;
        showOpenedStory();
    } else {
        closeStoryViewer();
    }
}

// Clicking the photo/video moves to the next story
$("viewerStage").addEventListener("click", () => {
    if (openedStoryUser) nextStory();
});

function drawStoryLike() {
    const story = currentStory();
    const button = $("storyLikeButton");

    button.classList.toggle("liked", story.isLiked);
    button.replaceChildren(icon("heart", story.isLiked ? "solid" : "regular"));
    if (openedStoryUser._id === me._id && story.likeCount) {
        button.appendChild(el("span", "", story.likeCount));
    }
}

$("storyLikeButton").addEventListener("click", function () {
    const story = currentStory();

    run(this, async () => {
        const { data } = await StoryAPI.toggleLike(story._id);
        story.likeCount += data.isLiked ? 1 : -1;
        story.isLiked = data.isLiked;
        if (currentStory() === story) {
            drawStoryLike();
            pop(this);
        }
    });
});

$("storyReplyForm").addEventListener("submit", function (event) {
    event.preventDefault();

    const input = $("storyReplyInput");
    const text = input.value.trim();
    if (!text) return;

    run(this.querySelector("button"), async () => {
        await StoryAPI.reply(currentStory()._id, text);
        input.value = "";
        input.blur();
        $("storyToast").classList.remove("hidden");
        setTimeout(() => $("storyToast").classList.add("hidden"), 2500);
    });
});

$("storyMuteButton").addEventListener("click", () => {
    storyMuted = !storyMuted;
    drawStoryControls();
});

$("storyPauseButton").addEventListener("click", () => {
    storyPaused = !storyPaused;
    drawStoryControls();
});

$("storyShareButton").addEventListener("click", () => openShareMenu(currentStory().media.url));

$("storyMenuButton").addEventListener("click", () => {
    const story = currentStory();

    openActionMenu(openedStoryUser._id === me._id
        ? [{ label: "Delete", danger: true, action: () => deleteStory(story) }]
        : [{ label: "Copy link", action: () => copyLink(story.media.url) }]);
});

function deleteStory(story) {
    if (!confirm("Delete this story?")) return;
    if (!confirm("This permanently deletes the story. Delete permanently?")) return;

    run(null, async () => {
        await StoryAPI.remove(story._id);
        closeStoryViewer();
        await loadStories();
    });
}

function closeStoryViewer() {
    stopStory();
    $("storyViewer").classList.add("hidden");
    $("storyReplyInput").value = "";
    $("storyReplyInput").blur();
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

// Small bounce after a like or save
function pop(button) {
    button.classList.remove("pop");
    void button.offsetWidth;
    button.classList.add("pop");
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
        pop(button);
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
        pop(button);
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

    let replyTo = null;

    const commentThread = (comment, line) => {
        const item = el("div", comment.parent ? "commentItem commentReply" : "commentItem");
        const main = el("div", "commentMain");
        const reply = el("button", "commentAction", "Reply");
        const like = el("button", "commentHeart");

        const draw = () => {
            like.classList.toggle("liked", comment.isLiked);
            like.title = comment.isLiked ? "Unlike" : "Like";
            like.replaceChildren(icon("heart", comment.isLiked ? "solid" : "regular"));
            if (comment.likeCount) like.appendChild(el("span", "", comment.likeCount));
        };

        like.type = reply.type = "button";
        like.onclick = () => run(like, async () => {
            const { data } = await PostAPI.toggleCommentLike(comment._id);
            Object.assign(comment, data);
            draw();
            pop(like);
        });
        reply.onclick = () => {
            const name = comment.owner?.username || "user";
            replyTo = { id: comment._id, prefix: "@" + name + " " };
            input.value = replyTo.prefix;
            input.focus();
        };

        draw();
        main.append(line(comment), reply);
        item.append(main, like);
        return item;
    };

    const load = async () => {
        const { data } = await PostAPI.getComments(post._id);
        list.innerHTML = "";

        if (!data.length) list.appendChild(el("p", "muted", "No comments yet."));

        const line = (comment) => {
            const item = el("p", "comment");
            item.append(el("b", "", (comment.owner?.username || "user") + " "), comment.content);
            return item;
        };

        // Oldest reply first, directly under its comment
        data.filter((comment) => !comment.parent).forEach((comment) => {
            list.appendChild(commentThread(comment, line));
            data.filter((reply) => reply.parent === comment._id).reverse()
                .forEach((reply) => list.appendChild(commentThread(reply, line)));
        });

        post.commentCount = data.length;
        countElement.textContent = data.length;
    };

    const submit = () => {
        const text = input.value.trim();
        if (!text) return;

        run(send, async () => {
            // It is a reply only while the @name is still there
            const parentId = replyTo && text.startsWith(replyTo.prefix.trim()) ? replyTo.id : undefined;
            await PostAPI.addComment(post._id, text, parentId);
            replyTo = null;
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

    if (post.owner?._id === me?._id) {
        const more = el("button", "postMenuButton");
        more.type = "button";
        more.title = "More options";
        more.appendChild(icon("ellipsis-vertical"));
        more.onclick = () => openActionMenu([{ label: "Delete", danger: true, action: () => deletePost(post) }]);
        user.appendChild(more);
    }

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
        likeButton(post, "actionButton", "heart", "liked"),
        comments,
        share,
        saveButton(post, "actionButton saveButton", true)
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

let reelsMuted = false;

// A reel that is scrolled out of view stops playing
const reelWatcher = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
        if (entry.intersectionRatio < 0.5) entry.target.pause();
    });
}, { threshold: 0.5 });

function reelControls(video) {
    const play = el("button", "reelPlayToggle");
    const speaker = el("button", "reelSoundButton");

    const draw = () => {
        video.muted = reelsMuted;
        speaker.replaceChildren(icon(reelsMuted ? "volume-xmark" : "volume-high"));
        speaker.title = reelsMuted ? "Turn sound on" : "Turn sound off";
    };

    play.type = speaker.type = "button";
    play.setAttribute("aria-label", "Play or pause");
    play.onclick = () => {
        if (!video.paused) return video.pause();

        document.querySelectorAll("#reelsList video").forEach((other) => other.pause());
        video.muted = reelsMuted;
        video.play().catch(() => {});
    };
    speaker.onclick = () => {
        reelsMuted = !reelsMuted;
        document.querySelectorAll("#reelsList video").forEach((other) => { other.muted = reelsMuted; });
        document.querySelectorAll(".reelSoundButton").forEach((button) => button.dispatchEvent(new Event("redraw")));
    };
    speaker.addEventListener("redraw", draw);

    draw();
    return [play, speaker];
}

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
    const video = mediaElement(reel.media[0]);
    video.controls = false;
    video.loop = true;
    videoWrap.append(video, ...reelControls(video));
    reelWatcher.observe(video);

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
    $("coverImage").classList.toggle("hidden", !me.coverimage);
    if (me.coverimage) $("coverImage").src = me.coverimage;
    else $("coverImage").removeAttribute("src");
}

function fillGrid(container, posts) {
    container.innerHTML = "";

    posts.forEach((post) => {
        const item = el("div", "profilePostItem");
        const media = mediaElement(post.media[0], post.caption);
        media.controls = false;
        item.appendChild(media);
        item.tabIndex = 0;
        item.onclick = () => openPostViewer(post);
        item.onkeydown = (event) => { if (event.key === "Enter") openPostViewer(post); };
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

// Larger view of a profile post
function openPostViewer(post) {
    $("postViewerBody").replaceChildren(postCard(post));
    $("postViewer").classList.remove("hidden");
}

function closePostViewer() {
    $("postViewer").classList.add("hidden");
    $("postViewerBody").replaceChildren();
    loadProfile().catch((error) => console.error(error));
}

function deletePost(post) {
    // Two separate confirmations before anything is removed
    if (!confirm("Delete this post?")) return;
    if (!confirm("This permanently deletes the post and its comments. It cannot be undone. Delete permanently?")) return;

    run(null, async () => {
        await PostAPI.deletePost(post._id);
        if (!$("postViewer").classList.contains("hidden")) closePostViewer();
        await loadFeed();
    });
}

// Small menu with the given choices and Cancel
function openActionMenu(items) {
    const close = () => $("actionMenu").classList.add("hidden");

    $("actionMenuList").replaceChildren(...[...items, { label: "Cancel" }].map((item) => {
        const button = el("button", item.danger ? "danger" : "", item.label);
        button.type = "button";
        button.onclick = () => { close(); item.action?.(); };
        return button;
    }));
    $("actionMenu").classList.remove("hidden");
}

// Closes a window when the dark area outside it is clicked
function closeOnOutsideClick(id, close) {
    let pressedOutside = false;
    $(id).addEventListener("pointerdown", (event) => { pressedOutside = event.target === $(id); });
    $(id).addEventListener("click", (event) => {
        if (pressedOutside && event.target === $(id)) close();
    });
}

closeOnOutsideClick("postViewer", closePostViewer);
closeOnOutsideClick("actionMenu", () => $("actionMenu").classList.add("hidden"));
closeOnOutsideClick("storyViewer", () => closeStoryViewer());

$("coverImageInput").addEventListener("change", function () {
    const file = this.files[0];
    if (!file) return;

    run(document.querySelector(".coverAddButton"), async () => {
        this.value = "";
        await UserAPI.updateCoverImage(file);
        await loadMe();
    });
});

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
        const panel = event.target.closest(".reelCommentPanel");

        if (panel) {
            const list = panel.querySelector(".reelCommentsList");
            const canScroll = list.contains(event.target) && (event.deltaY > 0
                ? list.scrollTop + list.clientHeight < list.scrollHeight - 1
                : list.scrollTop > 0);
            if (!canScroll) event.preventDefault();
            return;
        }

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
