
const registerForm = document.getElementById("registerForm");

registerForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const name = document.getElementById("registerName").value.trim();
    const username = document.getElementById("registerUsername").value.trim();
    const email = document.getElementById("registerEmail").value.trim();
    const password = document.getElementById("registerPassword").value;

    const message = document.getElementById("registerMessage");

    message.classList.add("hidden");

    if (!name || !username || !email || password.length < 8) {
        message.textContent = "Fill in every field. The password needs at least 8 characters.";
        message.classList.remove("hidden");
        return;
    }

    try {
        await ConnectoAPI.AuthAPI.register({
            name,
            username,
            email,
            password
        });

        message.textContent = "Registration successful! Redirecting to login...";
        message.classList.add("success");
        message.classList.remove("hidden");

        setTimeout(function() {
            window.location.href = "login.html";
        }, 1000);

    } catch (error) {
        message.textContent = error.message;
        message.classList.remove("hidden");
    }
});
