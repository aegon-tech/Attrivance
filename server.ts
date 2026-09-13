import express from "express";
import path from "path";
import http from "http";
import { spawn, ChildProcess } from "child_process";
import { createServer as createViteServer } from "vite";

const PORT = 3000;
const PYTHON_PORT = 5001;
let pythonProcess: ChildProcess | null = null;

/**
 * Spawns the Python retention_core service subprocess.
 */
function startPythonService(): Promise<void> {
  return new Promise((resolve) => {
    console.log(`Starting retention_core Python service on port ${PYTHON_PORT}...`);
    pythonProcess = spawn("python3", ["-m", "retention_core.service", String(PYTHON_PORT)], {
      cwd: process.cwd(),
      stdio: ["ignore", "pipe", "pipe"],
    });

    pythonProcess.stdout?.on("data", (data) => {
      console.log(`[Python Core]: ${data.toString().trim()}`);
    });

    pythonProcess.stderr?.on("data", (data) => {
      console.error(`[Python Core Error]: ${data.toString().trim()}`);
    });

    pythonProcess.on("close", (code) => {
      console.log(`[Python Core]: Process exited with code ${code}`);
    });

    // Poll for Python service health
    let attempts = 0;
    const interval = setInterval(() => {
      attempts++;
      const req = http.get(`http://127.0.0.1:${PYTHON_PORT}/api/health`, (res) => {
        if (res.statusCode === 200) {
          clearInterval(interval);
          console.log("retention_core Python service is healthy and ready.");
          resolve();
        }
      });

      req.on("error", () => {
        if (attempts > 30) {
          clearInterval(interval);
          console.error("Warning: Python retention service health check timed out. Continuing...");
          resolve();
        }
      });
    }, 200);
  });
}

/**
 * Proxies API requests to the Python microservice.
 */
function proxyToPython(req: express.Request, res: express.Response) {
  const targetPath = req.originalUrl;
  const options: http.RequestOptions = {
    hostname: "127.0.0.1",
    port: PYTHON_PORT,
    path: targetPath,
    method: req.method,
    headers: {
      ...req.headers,
      host: `127.0.0.1:${PYTHON_PORT}`,
    },
  };

  const proxyReq = http.request(options, (proxyRes) => {
    res.writeHead(proxyRes.statusCode || 500, proxyRes.headers);
    proxyRes.pipe(res, { end: true });
  });

  proxyReq.on("error", (err) => {
    console.error(`Proxy error to ${targetPath}:`, err.message);
    if (!res.headersSent) {
      res.status(502).json({
        success: false,
        error: "Retention analytical core service unavailable",
        detail: err.message,
      });
    }
  });

  req.pipe(proxyReq, { end: true });
}

async function startServer() {
  await startPythonService();

  const app = express();

  // Handle json bodies for routes that need preprocessing, but for proxy we can stream or use middleware
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ extended: true, limit: "50mb" }));

  // API Health Check
  app.get("/api/health", (req, res) => {
    proxyToPython(req, res);
  });

  // Proxy all /api/* routes to Python retention_core service
  app.all("/api/*", (req, res) => {
    // If body was parsed by express.json(), we need to write it to proxyReq
    const targetPath = req.originalUrl;
    const bodyData = req.body ? JSON.stringify(req.body) : "";
    const headers: http.OutgoingHttpHeaders = {
      ...req.headers,
      host: `127.0.0.1:${PYTHON_PORT}`,
    };

    if (bodyData) {
      headers["content-length"] = Buffer.byteLength(bodyData);
      headers["content-type"] = "application/json";
    }

    const proxyReq = http.request(
      {
        hostname: "127.0.0.1",
        port: PYTHON_PORT,
        path: targetPath,
        method: req.method,
        headers,
      },
      (proxyRes) => {
        res.writeHead(proxyRes.statusCode || 500, proxyRes.headers);
        proxyRes.pipe(res, { end: true });
      }
    );

    proxyReq.on("error", (err) => {
      console.error(`Proxy error on ${targetPath}:`, err.message);
      if (!res.headersSent) {
        res.status(502).json({
          success: false,
          error: "Retention analytical core service unavailable",
          detail: err.message,
        });
      }
    });

    if (bodyData && (req.method === "POST" || req.method === "PUT")) {
      proxyReq.write(bodyData);
    }
    proxyReq.end();
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`Decision Support Server listening on http://0.0.0.0:${PORT}`);
  });

  // Graceful shutdown
  const cleanExit = () => {
    console.log("Shutting down servers...");
    if (pythonProcess) {
      pythonProcess.kill("SIGTERM");
    }
    server.close(() => {
      process.exit(0);
    });
  };

  process.on("SIGINT", cleanExit);
  process.on("SIGTERM", cleanExit);
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
