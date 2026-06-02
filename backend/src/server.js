import http from "http";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import { Server } from "socket.io";
import { config } from "./config.js";
import { authRequired, errorHandler } from "./middleware.js";
import { createRouter } from "./routes.js";

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: config.corsOrigin, credentials: true }
});

app.use(helmet());
app.use(cors({ origin: config.corsOrigin, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
app.use(rateLimit({ windowMs: 60 * 1000, max: 120 }));

app.use("/api", createRouter(io));
app.use(errorHandler);

io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) return next(new Error("Unauthorized"));
  return next();
});

io.on("connection", (socket) => {
  socket.on("workspace:join", ({ workspaceId }) => {
    socket.join(`workspace:${workspaceId}`);
  });
  socket.on("workspace:leave", ({ workspaceId }) => {
    socket.leave(`workspace:${workspaceId}`);
  });
});

server.listen(config.port, () => {
  console.log(`StartupOps API listening on ${config.port}`);
});
