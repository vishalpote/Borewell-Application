module.exports = function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.name === "SequelizeUniqueConstraintError") {
    return res.status(409).json({ message: "That record already exists." });
  }
  if (error.name === "SequelizeValidationError" || error.name === "SequelizeForeignKeyConstraintError") {
    return res.status(400).json({ message: error.errors?.[0]?.message || "The submitted data is not valid." });
  }
  if (error.name === "ZodError") {
    return res.status(400).json({ message: error.issues[0]?.message || "The submitted data is not valid." });
  }
  console.error(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`, error);
  return res.status(500).json({ message: "Something went wrong. Please try again." });
};
