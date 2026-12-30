document.getElementById("resetForm").addEventListener("submit", async function (event) {
    event.preventDefault();

    const token = new URLSearchParams(window.location.search).get("token");
    const password = document.getElementById("newPassword").value;
    const message = document.getElementById("resetMessage");

    const show = (text, success) => {
        message.textContent = text;
        message.classList.toggle("success", success);
        message.classList.remove("hidden");
    };

    if (!token) return show("This reset link is incomplete. Request a new one.", false);

    try {
        await ConnectoAPI.AuthAPI.resetPassword(token, password);
        show("Password changed. Opening sign in...", true);
        setTimeout(() => { window.location.href = "login.html"; }, 1500);
    } catch (error) {
        show(error.message, false);
    }
});
