import { Auth } from "./auth.js";

const form = document.getElementById("loginForm");
const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");
const message = document.getElementById("message");
const button = document.getElementById("loginButton");

document.getElementById("togglePassword").addEventListener("click", () => {
    const visible = passwordInput.type === "password";
    passwordInput.type = visible ? "text" : "password";

    document.getElementById("togglePassword").textContent =
        visible ? "Hide" : "Show";
});

// If already logged in, redirect to the application.
if (Auth.getToken() && Auth.getUser()) {
    window.location.href = "/index.html";
}

form.addEventListener("submit", async (event) => {
    event.preventDefault();

    message.textContent = "";
    message.className = "message";

    button.disabled = true;
    button.textContent = "Signing in...";

    try {
        const user = await Auth.login(
            usernameInput.value,
            passwordInput.value
        );

        message.textContent = `Welcome ${user.fullName}`;
        message.className = "message";

        window.location.href = "/index.html";

    } catch (error) {
        message.textContent = error.message || "Login failed.";
        message.className = "message error";
    } finally {
        button.disabled = false;
        button.textContent = "Sign In";
    }
});