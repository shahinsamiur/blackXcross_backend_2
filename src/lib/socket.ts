import { Server as HttpServer } from "http";
import { Server } from "socket.io";
import jwt, { JwtPayload } from "jsonwebtoken";
import env from "../config/env.js";
import allowedOrigins from "../config/allowedOrigins.js";
import { prisma } from "./prisma.js";

interface SocketTokenPayload extends JwtPayload {
  id: string;
}

const BLOCKED_STATUSES = ["SUSPENDED", "BANNED"];
const TOKEN_COOKIE_PREFIX = "token=";

let io: Server | null = null;

export const userRoom = (userId: string) => `user:${userId}`;

export const emitToUser = (userId: string, event: string, payload: unknown) => {
  io?.to(userRoom(userId)).emit(event, payload);
};

const getTokenFromCookieHeader = (cookieHeader?: string): string | null => {
  if (!cookieHeader) return null;
  const tokenCookie = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(TOKEN_COOKIE_PREFIX));
  return tokenCookie
    ? decodeURIComponent(tokenCookie.slice(TOKEN_COOKIE_PREFIX.length))
    : null;
};

export const initSocket = (httpServer: HttpServer): Server => {
  io = new Server(httpServer, {
    cors: { origin: allowedOrigins, credentials: true },
    allowRequest: (req, callback) => {
      const { origin } = req.headers;
      callback(null, !origin || allowedOrigins.includes(origin));
    },
  });

  io.use(async (socket, next) => {
    try {
      const token = getTokenFromCookieHeader(socket.handshake.headers.cookie);
      if (!token) return next(new Error("Unauthorized"));

      const decoded = jwt.verify(token, env.jwtSecret) as SocketTokenPayload;
      const user = await prisma.user.findUnique({
        where: { id: decoded.id },
        select: { id: true, status: true },
      });
      if (!user || BLOCKED_STATUSES.includes(String(user.status))) {
        return next(new Error("Unauthorized"));
      }

      socket.data.userId = user.id;
      next();
    } catch {
      next(new Error("Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    socket.join(userRoom(socket.data.userId as string));
  });

  return io;
};