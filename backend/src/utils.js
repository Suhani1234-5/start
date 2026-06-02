import jwt from "jsonwebtoken";
import { config } from "./config.js";

export function signAccessToken(userId) {
  return jwt.sign({ sub: userId, type: "access" }, config.jwtAccessSecret, {
    expiresIn: config.accessTokenTtl
  });
}

export function signRefreshToken(userId) {
  return jwt.sign({ sub: userId, type: "refresh" }, config.jwtRefreshSecret, {
    expiresIn: config.refreshTokenTtl
  });
}

export function makeInviteCode() {
  return Math.random().toString(36).slice(2, 10).toUpperCase();
}

export function parsePagination(query) {
  const page = Math.max(1, Number(query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(query.limit || 20)));
  return { skip: (page - 1) * limit, take: limit };
}
