
import "dotenv/config";

import express from "express";
import mongoose from "mongoose";
import helmet from "helmet";
import compression from "compression";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";

import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

import routes from "./routes.js";

import {
  initializeIndexes,
} from "./models.js";

import {
  validateConfig,
  seedAccounts,
  originProtection,
  PRODUCTION,
} from "./security.js";

const app = express();

const PORT = Number(
  process.env.PORT || 5000
);

const __filename = fileURLToPath(
  import.meta.url
);

const __dirname = path.dirname(
  __filename
);

const frontendDist = path.resolve(
  __dirname,
  "../frontend/dist"
);

const frontendIndex = path.join(
  frontendDist,
  "index.html"
);

let server;
let ready = false;

// =========================================
// SERVER CONFIGURATION
// =========================================

app.disable("x-powered-by");

app.set(
  "trust proxy",
  Number(
    process.env.TRUST_PROXY_HOPS ||
    (process.env.RENDER ? 1 : 0)
  )
);

// =========================================
// SECURITY HEADERS
// =========================================

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],

        scriptSrc: ["'self'"],

        styleSrc: [
          "'self'",
          "'unsafe-inline'",
          "https://fonts.googleapis.com",
        ],

        fontSrc: [
          "'self'",
          "https://fonts.gstatic.com",
        ],

        imgSrc: [
          "'self'",
          "data:",
          "blob:",
        ],

        connectSrc: ["'self'"],

        objectSrc: ["'none'"],

        frameAncestors: ["'none'"],

        upgradeInsecureRequests:
          PRODUCTION ? [] : null,
      },
    },

    strictTransportSecurity:
      PRODUCTION
        ? {
            maxAge: 15552000,
            includeSubDomains: true,
          }
        : false,
  })
);

app.use(compression());

app.use(
  express.json({
    limit: "32kb",
  })
);

app.use(cookieParser());

// =========================================
// HEALTH CHECKS
// =========================================

app.get(
  "/api/health",
  (req, res) => {
    res.set(
      "Cache-Control",
      "no-store"
    );

    res.json({
      status: "ok",

      databaseReady:
        ready &&
        mongoose.connection.readyState === 1,
    });
  }
);

app.get(
  "/api/ready",
  (req, res) => {
    const connected =
      ready &&
      mongoose.connection.readyState === 1;

    res.set(
      "Cache-Control",
      "no-store"
    );

    res.status(
      connected ? 200 : 503
    ).json({
      ready: connected,
    });
  }
);

// =========================================
// API PROTECTION
// =========================================

app.use(
  "/api",

  (req, res, next) => {
    res.set(
      "Cache-Control",
      "private, no-store"
    );

    if (
      !ready ||
      mongoose.connection.readyState !== 1
    ) {
      return res.status(503).json({
        message:
          "Database is temporarily unavailable.",
      });
    }

    next();
  },

  rateLimit({
    windowMs: 60 * 1000,
    limit: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      message:
        "Too many requests. Please try again shortly.",
    },
  }),

  originProtection,

  routes
);

// Unknown API endpoints must return JSON,
// not the React HTML page.

app.use(
  "/api",
  (req, res) => {
    res.status(404).json({
      message: "API endpoint not found.",
    });
  }
);

// =========================================
// SERVE REACT FRONTEND
// =========================================

if (fs.existsSync(frontendIndex)) {
  // Vite creates hashed asset filenames.
  // These files can be safely cached.

  app.use(
    "/assets",

    express.static(
      path.join(frontendDist, "assets"),

      {
        maxAge: "1y",
        immutable: true,
        index: false,
      }
    )
  );

  app.use(
    express.static(
      frontendDist,

      {
        index: false,
        maxAge: 0,
      }
    )
  );

  // React Router fallback.
  // Express 5 compatible middleware.

  app.use((req, res, next) => {
    if (
      req.method !== "GET" &&
      req.method !== "HEAD"
    ) {
      return next();
    }

    if (
      path.extname(req.path) ||
      !req.accepts("html")
    ) {
      return next();
    }

    res.set(
      "Cache-Control",
      "no-cache"
    );

    res.sendFile(frontendIndex);
  });
} else {
  app.get("/", (req, res) => {
    res.json({
      message:
        "OurSpend backend is running. Build React to serve the complete website.",
    });
  });
}

// =========================================
// NOT FOUND
// =========================================

app.use((req, res) => {
  res.status(404).json({
    message: "Page not found.",
  });
});

// =========================================
// CENTRAL ERROR HANDLER
// =========================================

app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  if (error.code === 11000) {
    return res.status(409).json({
      message: "A duplicate record already exists.",
    });
  }

  if (error.name === "ValidationError") {
    return res.status(400).json({
      message: "Invalid record details.",
    });
  }

  if (error.name === "CastError") {
    return res.status(400).json({
      message: "Invalid record ID.",
    });
  }

  const status =
    Number.isInteger(error.status) &&
    error.status >= 400 &&
    error.status < 600

      ? error.status
      : 500;

  if (status >= 500) {
    console.error(
      "Server error:",
      error.name,
      error.code || ""
    );
  }

  res.status(status).json({
    message:
      status >= 500
        ? "Something went wrong. Please try again."
        : error.message,
  });
});

// =========================================
// DATABASE AND STARTUP
// =========================================

async function start() {
  validateConfig();

  if (
    PRODUCTION &&
    !fs.existsSync(frontendIndex)
  ) {
    throw new Error(
      "React production build is missing."
    );
  }

  await mongoose.connect(
    process.env.MONGODB_URI,

    {
      dbName: "ourspend",

      maxPoolSize: Number(
        process.env.DB_MAX_POOL_SIZE || 10
      ),

      minPoolSize: 0,

      serverSelectionTimeoutMS: 10000,

      maxIdleTimeMS: 60000,

      autoIndex: true,
    }
  );

  console.log(
    "MongoDB connected successfully."
  );

  await initializeIndexes();

  console.log(
    "Database indexes initialized."
  );

  await seedAccounts();

  ready = true;

  server = app.listen(
    PORT,
    "0.0.0.0",

    () => {
      console.log(
        `OurSpend listening on port ${PORT}`
      );

      console.log(
        fs.existsSync(frontendIndex)
          ? "React frontend is available."
          : "API development mode."
      );
    }
  );

  server.requestTimeout = 30000;
  server.headersTimeout = 15000;
  server.keepAliveTimeout = 5000;
}

// =========================================
// GRACEFUL SHUTDOWN
// =========================================

let shuttingDown = false;

async function shutdown() {
  if (shuttingDown) return;

  shuttingDown = true;
  ready = false;

  const force = setTimeout(() => {
    process.exit(1);
  }, 10000);

  force.unref();

  try {
    if (server) {
      await new Promise(resolve => {
        server.close(resolve);
        server.closeIdleConnections?.();
      });
    }

    await mongoose.disconnect();

    clearTimeout(force);

    process.exit(0);
  } catch {
    process.exit(1);
  }
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

start().catch(async error => {
  console.error(
    "Startup failed:",
    error.name,
    error.message
  );

  await mongoose.disconnect().catch(
    () => {}
  );

  process.exit(1);
});
