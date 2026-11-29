
// ======================================
// EMPLOYEE360 AUTHENTICATION ADDITION
// ======================================

const AUTH_API = "/odata/v4/auth";

let authToken = sessionStorage.getItem("employee360_token");
let currentUser = null;

async function authRequest(action, data) {

    const response = await fetch(`${AUTH_API}/${action}`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(data)
    });

    const result = await response.json().catch(() => null);

    if (!response.ok) {
        throw new Error(
            result?.error?.message || "Authentication failed."
        );
    }

    return result;
}

function showLogin() {

    document.getElementById("loginScreen")
        ?.classList.remove("hidden");

    document.getElementById("appShell")
        ?.classList.add("hidden");
}

function showApplication(user) {

    currentUser = user;

    document.getElementById("loginScreen")
        ?.classList.add("hidden");

    document.getElementById("appShell")
        ?.classList.remove("hidden");

    const name = user.fullName || user.username;

    document.getElementById("profileName").textContent = name;

    document.getElementById("profileRole").textContent = user.role;

    const avatar = document.querySelector(".profile .avatar");

    if (avatar) {
        avatar.textContent = name
            .split(" ")
            .map(part => part[0])
            .join("")
            .slice(0, 2)
            .toUpperCase();
    }

    navigate("dashboard");
}

document.getElementById("loginForm")
    ?.addEventListener("submit", async event => {

        event.preventDefault();

        const username = document
            .getElementById("loginUsername").value.trim();

        const password = document
            .getElementById("loginPassword").value;

        const errorElement = document.getElementById("loginError");
        const button = document.getElementById("loginButton");

        errorElement.textContent = "";
        button.disabled = true;
        button.textContent = "Signing in...";

        try {

            const result = await authRequest("login", {
                username,
                password
            });

            authToken = result.token;

            sessionStorage.setItem(
                "employee360_token",
                authToken
            );

            showApplication(result.user);

        } catch (error) {

            errorElement.textContent = error.message;

        } finally {

            button.disabled = false;
            button.textContent = "Sign In";
        }
    });

async function restoreSession() {

    if (!authToken) {
        showLogin();
        return;
    }

    try {

        const result = await authRequest("currentUser", {
            token: authToken
        });

        showApplication(result.user);

    } catch (error) {

        authToken = null;

        sessionStorage.removeItem("employee360_token");

        showLogin();
    }
}

document.getElementById("logoutButton")
    ?.addEventListener("click", async () => {

        try {
            if (authToken) {
                await authRequest("logout", {
                    token: authToken
                });
            }
        } catch (error) {
            console.error("Logout error:", error);
        }

        authToken = null;
        currentUser = null;

        sessionStorage.removeItem("employee360_token");

        showLogin();
    });

export const Auth = {
    getToken() {
        return sessionStorage.getItem("authToken");
    },

    getUser() {
        const value = sessionStorage.getItem("authUser");
        return value ? JSON.parse(value) : null;
    },

    setSession(token, user) {
        sessionStorage.setItem("authToken", token);
        sessionStorage.setItem("authUser", JSON.stringify(user));
    },

    clearSession() {
        sessionStorage.removeItem("authToken");
        sessionStorage.removeItem("authUser");
    },

    async call(action, payload) {
        const response = await fetch(`${AUTH_API}/${action}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error?.message || "Request failed");
        }

        return result.value;
    },

    async login(username, password) {
        const raw = await this.call("login", { username, password });
        const result = typeof raw === "string" ? JSON.parse(raw) : raw;

        if (!result.success) {
            throw new Error(result.message);
        }

        this.setSession(result.token, result.user);
        return result.user;
    },

    async createUser(data) {
        const raw = await this.call("createUser", {
            token: this.getToken(),
            ...data
        });

        return typeof raw === "string" ? JSON.parse(raw) : raw;
    },

    async logout() {
        try {
            await this.call("logout", {
                token: this.getToken()
            });
        } finally {
            this.clearSession();
            window.location.href = "/login.html";
        }
    },

    dashboardFor(role) {
        const dashboards = {
            SUPERADMIN: "superadmin",
            ADMIN: "admin",
            HR: "hr",
            MANAGER: "manager",
            EMPLOYEE: "employee"
        };

        return dashboards[String(role || "").toUpperCase()] || "employee";
    },

    requireLogin() {
        if (!this.getToken() || !this.getUser()) {
            window.location.href = "/login.html";
            return false;
        }

        return true;
    }
};