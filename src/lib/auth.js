import jwt from "jsonwebtoken";

const SECRET = process.env.JWT_SECRET;

export function createToken(payload) {
  return jwt.sign(payload, SECRET, { expiresIn: "6h" });
}

export function verifyToken(token) {
  try {
    return jwt.verify(token, SECRET);
  } catch {
    return null;
  }
}

// Pull token from Authorization: Bearer <token> header
export function getTokenFromRequest(req) {
  const authHeader = req.headers.get("authorization");
  if (!authHeader) return null;
  return authHeader.replace("Bearer ", "");
}
