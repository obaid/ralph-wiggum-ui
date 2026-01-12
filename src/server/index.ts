/**
 * Ralph Wiggum UI - Web Server
 */

import express from 'express';
import { createServer as createHttpServer, Server as HttpServer } from 'http';
import { Server as SocketServer } from 'socket.io';
import cors from 'cors';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { createApiRouter } from './api.js';
import { createTaskRunner, TaskRunner } from './runner.js';
import type { Config } from '../types/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export interface ServerContext {
  cwd: string;
  config: Config;
  io: SocketServer;
  taskRunner: TaskRunner;
}

export interface ServerInstance {
  httpServer: HttpServer;
  io: SocketServer;
  close: () => Promise<void>;
}

export function createServer(cwd: string, config: Config): ServerInstance {
  const app = express();
  const httpServer = createHttpServer(app);

  // Setup Socket.io
  const io = new SocketServer(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  // Create task runner
  const taskRunner = createTaskRunner(cwd, config, io);

  // Server context
  const context: ServerContext = {
    cwd,
    config,
    io,
    taskRunner,
  };

  // Middleware
  app.use(cors());
  app.use(express.json());

  // API routes
  app.use('/api', createApiRouter(context));

  // Serve static files (the built UI)
  const staticPath = join(__dirname, '..', '..', 'dist', 'ui');
  app.use(express.static(staticPath));

  // SPA fallback
  app.get('*', (_req, res) => {
    res.sendFile(join(staticPath, 'index.html'));
  });

  // Socket.io connection handling
  io.on('connection', (socket) => {
    console.log(`Client connected: ${socket.id}`);

    // Send current state on connect
    socket.emit('connected', {
      project: config.project,
      taskRunner: taskRunner.getState(),
    });

    socket.on('disconnect', () => {
      console.log(`Client disconnected: ${socket.id}`);
    });
  });

  // Return server instance with close method
  return {
    httpServer,
    io,
    close: async () => {
      // Close all socket connections
      io.close();
      // Close HTTP server
      return new Promise((resolve) => {
        httpServer.close(() => resolve());
      });
    },
  };
}
