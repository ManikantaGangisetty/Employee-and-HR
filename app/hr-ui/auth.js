const AUTH_API = "/odata/v4/auth";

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