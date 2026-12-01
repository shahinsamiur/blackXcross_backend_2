import "dotenv/config";
import http from "http";
import env from "./config/env.js";
import logger from "./shared/logger/logger.js";
import app from "./app.js";
import { initSocket } from "./lib/socket.js";
import { registerChatSocketHandlers } from "./modules/chat/chatSocket.js";
// import { testDBConnection } from "./config/supabase_db.js";
// import connectDB from "./config/mongodb_db";
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    const httpServer = http.createServer(app);
    registerChatSocketHandlers(initSocket(httpServer));

    httpServer.listen(env.port, () => {
      logger.info(` Server running on port ${PORT}`);
    });
  } catch (err: any) {
    logger.error("Failed to start server:", err);
  }
};

startServer();