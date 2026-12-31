
export const getHealth = (req, res) => {
    res.status(200).json({
        success: true,
        message: "CodeGuard AI server is running!",
        service: "Backend API",
        timestamp: new Date().toISOString()
    });
};
