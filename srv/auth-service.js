import cds from "@sap/cds";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";

export default class AuthService extends cds.ApplicationService {

    async init() {
        const { AuthUsers, AuthSessions } = cds.entities("employee360");

        const normalizeRole = (role) => {
            const value = String(role || "")
                .trim()
                .toUpperCase()
                .replace(/[\s_-]+/g, "");

            const roles = {
                SUPERADMIN: "SUPERADMIN",
                ADMIN: "ADMIN",
                HR: "HR",
                MANAGER: "MANAGER",
                EMPLOYEE: "EMPLOYEE"
            };

            return roles[value] || null;
        };

        const normalizeUsername = (username) =>
            String(username || "").trim().toLowerCase();

        const hashToken = (token) =>
            crypto.createHash("sha256").update(token).digest("hex");

        const getSessionUser = async (token) => {
            if (!token) return null;

            const session = await SELECT.one.from(AuthSessions)
                .where({ tokenHash: hashToken(token) });

            if (!session) return null;

            if (new Date(session.expiresAt) <= new Date()) {
                await DELETE.from(AuthSessions).where({ ID: session.ID });
                return null;
            }

            const user = await SELECT.one.from(AuthUsers)
                .where({ ID: session.user_ID });

            return user?.isActive ? user : null;
        };

        const formatUser = (user) => ({
            ID: user.ID,
            username: user.username,
            firstName: user.firstName,
            lastName: user.lastName || "",
            fullName: `${user.firstName} ${user.lastName || ""}`.trim(),
            role: user.role,
            dashboard: user.role
        });

        // Create initial Super Admin only when database has no users.
        const firstUser = await SELECT.one.from(AuthUsers);

        if (!firstUser) {
            await INSERT.into(AuthUsers).entries({
                username: "mani",
                passwordHash: await bcrypt.hash("Mani@5378", 12),
                firstName: "Mani",
                lastName: "",
                role: "SUPERADMIN",
                isActive: true
            });

            console.log("Initial Super Admin created: mani");
        }

        // LOGIN
        this.on("login", async (req) => {
            const username = normalizeUsername(req.data.username);
            const password = String(req.data.password || "");

            const user = await SELECT.one.from(AuthUsers)
                .where({ username });

            if (!user || !user.isActive ||
                !(await bcrypt.compare(password, user.passwordHash))) {
                return JSON.stringify({
                    success: false,
                    message: "Invalid username or password."
                });
            }

            const token = crypto.randomBytes(32).toString("hex");

            await INSERT.into(AuthSessions).entries({
                tokenHash: hashToken(token),
                user_ID: user.ID,
                expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000)
                    .toISOString()
            });

            return JSON.stringify({
                success: true,
                token,
                user: formatUser(user)
            });
        });

        // CREATE USER - SUPER ADMIN ONLY
        this.on("createUser", async (req) => {
            const { token, username, password, firstName, lastName, role } =
                req.data;

            const loggedUser = await getSessionUser(token);

            if (!loggedUser || loggedUser.role !== "SUPERADMIN") {
                return JSON.stringify({
                    success: false,
                    message: "Only Super Admin can create users."
                });
            }

            const normalizedRole = normalizeRole(role);
            const normalizedUsername = normalizeUsername(username);

            if (!normalizedRole || normalizedRole === "SUPERADMIN") {
                return JSON.stringify({
                    success: false,
                    message: "Invalid role. You cannot create another Super Admin."
                });
            }

            if (!normalizedUsername || !password || !firstName?.trim()) {
                return JSON.stringify({
                    success: false,
                    message: "Username, password and first name are required."
                });
            }

            if (password.length < 8) {
                return JSON.stringify({
                    success: false,
                    message: "Password must contain at least 8 characters."
                });
            }

            const duplicate = await SELECT.one.from(AuthUsers)
                .where({ username: normalizedUsername });

            if (duplicate) {
                return JSON.stringify({
                    success: false,
                    message: "Username already exists."
                });
            }

            await INSERT.into(AuthUsers).entries({
                username: normalizedUsername,
                passwordHash: await bcrypt.hash(password, 12),
                firstName: firstName.trim(),
                lastName: (lastName || "").trim(),
                role: normalizedRole,
                isActive: true
            });

            return JSON.stringify({
                success: true,
                message: `${normalizedRole} created successfully.`
            });
        });

        // GET CURRENT USER
        this.on("currentUser", async (req) => {
            const user = await getSessionUser(req.data.token);

            if (!user) {
                return JSON.stringify({
                    success: false,
                    message: "Session expired. Please login again."
                });
            }

            return JSON.stringify({
                success: true,
                user: formatUser(user)
            });
        });

        // LOGOUT
        this.on("logout", async (req) => {
            if (req.data.token) {
                await DELETE.from(AuthSessions)
                    .where({ tokenHash: hashToken(req.data.token) });
            }

            return JSON.stringify({
                success: true,
                message: "Logged out successfully."
            });
        });

        return super.init();
    }
}