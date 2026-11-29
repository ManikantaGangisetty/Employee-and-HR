
const cds = require("@sap/cds");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");

const { SELECT, INSERT, DELETE } = cds.ql;

const SESSION_DAYS = 7;

function hashToken(token) {
    return crypto.createHash("sha256").update(token).digest("hex");
}

function makeUserInfo(user) {
    return {
        ID: user.ID,
        username: user.username,
        firstName: user.firstName,
        lastName: user.lastName || "",
        fullName: `${user.firstName} ${user.lastName || ""}`.trim(),
        role: user.role
    };
}

module.exports = cds.service.impl(async function () {
    const { AuthUsers, AuthSessions } = cds.entities("employee360");

    // Create initial Super Admin if not already present.
    const existing = await SELECT.one.from(AuthUsers).where({
        username: "mani"
    });

    if (!existing) {
        const passwordHash = await bcrypt.hash("Mani@537", 12);

        await INSERT.into(AuthUsers).entries({
            username: "mani",
            passwordHash,
            firstName: "Manikanta",
            lastName: "Gangisetty",
            role: "SUPERADMIN",
            isActive: true
        });

        console.log("Initial Employee360 Super Admin created.");
    }

    this.on("login", async (req) => {
        const username = String(req.data.username || "").trim().toLowerCase();
        const password = String(req.data.password || "");

        if (!username || !password) {
            return req.reject(400, "Username and password are required.");
        }

        const user = await SELECT.one.from(AuthUsers).where({
            username
        });

        if (!user || !user.isActive) {
            return req.reject(401, "Invalid username or password.");
        }

        const valid = await bcrypt.compare(password, user.passwordHash);

        if (!valid) {
            return req.reject(401, "Invalid username or password.");
        }

        const token = crypto.randomBytes(32).toString("hex");
        const expiresAt = new Date(
            Date.now() + SESSION_DAYS * 86400000
        );

        await INSERT.into(AuthSessions).entries({
            tokenHash: hashToken(token),
            user_ID: user.ID,
            expiresAt
        });

        return {
            token,
            user: makeUserInfo(user)
        };
    });

    this.on("currentUser", async (req) => {
        const token = String(req.data.token || "");

        if (!token) {
            return req.reject(401, "Session token missing.");
        }

        const tokenHash = hashToken(token);

        const session = await SELECT.one.from(AuthSessions).where({
            tokenHash
        });

        if (!session) {
            return req.reject(401, "Invalid session.");
        }

        if (new Date(session.expiresAt) <= new Date()) {
            await DELETE.from(AuthSessions).where({ tokenHash });
            return req.reject(401, "Session expired.");
        }

        const user = await SELECT.one.from(AuthUsers).where({
            ID: session.user_ID
        });

        if (!user || !user.isActive) {
            return req.reject(401, "User is inactive.");
        }

        return { user: makeUserInfo(user) };
    });

    this.on("logout", async (req) => {
        const token = String(req.data.token || "");

        if (token) {
            await DELETE.from(AuthSessions).where({
                tokenHash: hashToken(token)
            });
        }

        return true;
    });
});
