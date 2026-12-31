
import { checkDatabaseConnection } from "../config/db.js";

export const getHealth = async (req, res) => {
    try {
        const dbInfo = await checkDatabaseConnection();

        res.status(200).json({
            success: true,
            message: "CodeGuard AI server is running!",
            service: "Backend API",
            database: "connected",
            dbTime: dbInfo.server_time,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        console.error("Health check database error:", error.message);

        res.status(503).json({
            success: false,
            message: "Backend is running, but database connection failed.",
            service: "Backend API",
            database: "disconnected",
            timestamp: new Date().toISOString()
        });
    }
};
