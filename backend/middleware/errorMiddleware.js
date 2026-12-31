export function notFound(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, req, res, _next) {
  if (err?.code === "23505") {
    return res.status(409).json({
      success: false,
      message: "Resource already exists.",
    });
  }

  const statusCode = err?.statusCode || 500;
  const message = statusCode >= 500 ? "Internal server error." : err.message;

  if (statusCode >= 500) {
    console.error("Unhandled server error:", err);
  }

  const payload = {
    success: false,
    message,
  };

  if (err?.details) {
    payload.errors = err.details;
  }

  return res.status(statusCode).json(payload);
}
