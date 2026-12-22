const jwt = require("jsonwebtoken");
const { jwtSecret } = require("../config/env");

module.exports = function authenticate(req, res, next) {
  const authorization = req.get("authorization");
  if (!authorization || !authorization.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Sign in to continue." });
  }
  try {
    const payload = jwt.verify(authorization.slice(7), jwtSecret);
    if (!payload.sub || !payload.shopId || !payload.userCode) {
      return res.status(401).json({ message: "Your session has expired. Please sign in again." });
    }
    req.user = {
      id: payload.sub,
      shopId: payload.shopId,
      role: payload.role,
      userCode: payload.userCode,
      username: payload.username,
    };
    return next();
  } catch {
    return res.status(401).json({ message: "Your session has expired. Please sign in again." });
  }
};
