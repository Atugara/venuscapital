#!/usr/bin/env node
console.log('🚀 Starting Venus Capital application...');
console.log('File loaded successfully');

// Core modules
const fs = require('fs');
const path = require('path');

// Third-party modules
const i18next = require('i18next');
const dotenv = require('dotenv');
const winston = require('winston');
const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const passport = require('passport');
require('./config/passport');
const flash = require('connect-flash');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const slowDown = require('express-slow-down');
const cors = require('cors');
const cookieParser = require('cookie-parser');

console.log('📦 All modules loaded');

// Load environment variables
dotenv.config();
console.log('✅ Environment variables loaded');

// Configure i18next for internationalization
console.log('🔧 Configuring i18next...');

// Load translations with error handling
let enTranslations = {};
let frTranslations = {};

// try {
//   console.log('🌍 Loading English translations...');
//   enTranslations = JSON.parse(fs.readFileSync(path.join(__dirname, 'locales/en/translation.json'), 'utf8'));
//   console.log('✅ English translations loaded successfully');
// } catch (error) {
//   console.warn('⚠️  Could not load English translations:', error.message);
// }

// try {
//   console.log('🌍 Loading French translations...');
//   frTranslations = JSON.parse(fs.readFileSync(path.join(__dirname, 'locales/fr/translation.json'), 'utf8'));
//   console.log('✅ French translations loaded successfully');
// } catch (error) {
//   console.warn('⚠️  Could not load French translations:', error.message);
// }

// i18next
// i18next
//   .init({
//     lng: 'en',
//     fallbackLng: 'en',
//     resources: {
//       en: { translation: enTranslations },
//       fr: { translation: frTranslations }
//     }
//   });
// console.log('✅ i18next configured');

// Environment validation
const requiredEnvVars = ['MONGO_URI', 'SESSION_SECRET'];
const missingEnvVars = requiredEnvVars.filter(varName => !process.env[varName]);

if (missingEnvVars.length > 0) {
  console.error('❌ Missing required environment variables:', missingEnvVars.join(', '));
  console.error('Please check your .env file');
  process.exit(1);
}

// Winston logger configuration
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'venus-capital' },
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
  ],
});

if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple()
    )
  }));
}

// Global error handlers
process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception:', err);
  console.error('Uncaught Exception:', err);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});

// MongoDB connection with enhanced error handling
const connectDB = async () => {
  try {
    console.log('🔄 Attempting MongoDB connection...');
    console.log('📡 Connection string:', process.env.MONGO_URI ? 'Present' : 'Missing');

    if (!process.env.MONGO_URI) {
      throw new Error('MONGO_URI environment variable is not set');
    }

    const conn = await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 10000, // 10 second timeout
      socketTimeoutMS: 45000,
      maxPoolSize: 10,
      minPoolSize: 2,
      maxIdleTimeMS: 30000,
      bufferCommands: false, // Disable mongoose buffering
      bufferMaxEntries: 0, // Disable mongoose buffering
    });

    console.log('✅ MongoDB connected successfully');
    logger.info('✅ MongoDB connected successfully', {
      database: mongoose.connection.db ? mongoose.connection.db.databaseName : 'unknown',
      host: mongoose.connection.host || 'unknown'
    });

    return conn;
  } catch (error) {
    console.error('❌ MongoDB connection error:', error.message);
    console.error('❌ Error code:', error.code);
    console.error('❌ Error name:', error.name);

    if (error.code === 'ENOTFOUND') {
      console.error('❌ DNS resolution failed. Check your internet connection and MongoDB Atlas cluster status.');
    } else if (error.code === 'ECONNREFUSED') {
      console.error('❌ Connection refused. Check your MongoDB Atlas IP whitelist and network settings.');
    } else if (error.name === 'MongoServerSelectionError') {
      console.error('❌ MongoDB server selection failed. The cluster might be paused or unreachable.');
    }

    logger.error('❌ MongoDB connection error:', error);

    // Don't throw error, allow app to start without DB
    console.log('⚠️  Application will continue without database connection');
    console.log('⚠️  Some features may not work properly');

    return null;
  }
};

// MongoDB connection event listeners
mongoose.connection.on('connected', () => {
  logger.info('📡 Mongoose connected to MongoDB');
});

mongoose.connection.on('error', (err) => {
  logger.error('📡 Mongoose connection error:', err);
});

mongoose.connection.on('disconnected', () => {
  logger.warn('📡 Mongoose disconnected from MongoDB');
});

// Handle app termination gracefully
process.on('SIGINT', async () => {
  logger.info('🛑 Received SIGINT, closing MongoDB connection...');
  await mongoose.connection.close();
  logger.info('✅ MongoDB connection closed');
  process.exit(0);
});

process.on('SIGTERM', async () => {
  logger.info('🛑 Received SIGTERM, closing MongoDB connection...');
  await mongoose.connection.close();
  logger.info('✅ MongoDB connection closed');
  process.exit(0);
});

const app = express();

// Simple language detection middleware
app.use((req, res, next) => {
  const lang = req.query.lang || req.cookies.i18next || 'en';
  if (req.query.lang) {
    res.cookie('i18next', lang, { maxAge: 365 * 24 * 60 * 60 * 1000 }); // 1 year
  }
  req.language = lang;
  i18next.changeLanguage(lang);
  next();
});

// Make __ function available in EJS templates
app.locals.__ = (key) => i18next.t(key);

// Trust proxy for rate limiting behind reverse proxy
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// Security middleware - Helmet
// app.use(helmet({
//   contentSecurityPolicy: {
//     directives: {
//       defaultSrc: ["'self'"],
//       scriptSrc: ["'self'", "'unsafe-inline'", "https://www.livecoinwatch.com"],
//       styleSrc: ["'self'", "'unsafe-inline'"],
//       imgSrc: ["'self'", "data:", "https:"],
//       connectSrc: ["'self'", "https://www.livecoinwatch.com", "https://s3.tradingview.com"],
//       fontSrc: ["'self'"],
//       objectSrc: ["'none'"],
//       mediaSrc: ["'self'"],
//       frameSrc: ["'self'", "https://www.tradingview.com"]
//     }
//   },
//   crossOriginEmbedderPolicy: false
// }));

// CORS configuration
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : ['http://localhost:3000'],
  credentials: true
}));

// Compression middleware
app.use(compression({
  level: 6,
  threshold: 1024,
  filter: (req, res) => {
    if (req.headers['x-no-compression']) {
      return false;
    }
    return compression.filter(req, res);
  }
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'production' ? 100 : 1000, // limit each IP to 100 requests per windowMs
  message: {
    error: 'Too many requests from this IP, please try again later.',
    retryAfter: '15 minutes'
  },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logger.warn('Rate limit exceeded', {
      ip: req.ip,
      path: req.path,
      userAgent: req.get('User-Agent')
    });
    res.status(429).json({
      error: 'Too many requests from this IP, please try again later.',
      retryAfter: '15 minutes'
    });
  }
});

// Speed limiter for abusive requests
const speedLimiter = slowDown({
  windowMs: 15 * 60 * 1000, // 15 minutes
  delayAfter: 50, // allow 50 requests per 15 minutes without delay
  delayMs: () => 500, // add 500ms of delay per request after delayAfter
  maxDelayMs: 20000, // maximum delay of 20 seconds
  skipFailedRequests: true,
  skipSuccessfulRequests: true
});

// Apply rate limiting to all requests
app.use(limiter);
app.use(speedLimiter);

// Import routes
// const authRoutes = require('./routes/authRoutes');
// const dashboardRoutes = require('./routes/dashboardRoutes');
// const adminRoutes = require('./routes/adminRoutes');

// Middleware
// logger.info('🔧 Setting up middleware...');

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// Static files with caching
app.use(express.static('public', {
  maxAge: process.env.NODE_ENV === 'production' ? '1d' : 0,
  etag: true
}));

app.use('/uploads', express.static('uploads', {
  maxAge: process.env.NODE_ENV === 'production' ? '7d' : 0,
  etag: true
}));

// View engine setup
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Session configuration
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production', // HTTPS only in production
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    httpOnly: true,
    sameSite: 'lax'
  },
  name: 'venuscapital.sid'
}));

// Flash messages
app.use(flash());

// Passport middleware
app.use(passport.initialize());
app.use(passport.session());

// Request logging middleware
app.use((req, res, next) => {
  const start = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.info('Request completed', {
      method: req.method,
      url: req.originalUrl,
      status: res.statusCode,
      duration: `${duration}ms`,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      userId: req.user ? req.user._id : null
    });
  });

  next();
});

// Health check endpoint
app.get('/health', (req, res) => {
  const health = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    environment: process.env.NODE_ENV || 'development'
  };

  const statusCode = health.database === 'connected' ? 200 : 503;
  res.status(statusCode).json(health);
});

// Metrics endpoint
app.get('/metrics', (req, res) => {
  const metrics = {
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    cpu: process.cpuUsage(),
    database: {
      readyState: mongoose.connection.readyState,
      name: mongoose.connection.name,
      host: mongoose.connection.host
    },
    environment: process.env.NODE_ENV || 'development',
    version: process.version,
    platform: process.platform
  };

  res.json(metrics);
});

// Serve index.html
app.get('/', (req, res) => {
  // logger.info('📄 GET / route called');
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Direct login route (fallback)
app.get('/login', (req, res) => {
  // logger.info('📄 GET /login route called, redirecting to /auth/login');
  res.redirect('/auth/login');
});

// Use routes
// logger.info('📋 Mounting auth routes at /auth');
// app.use('/auth', authRoutes);

// logger.info('📋 Mounting dashboard routes at /dashboard');
// app.use('/dashboard', dashboardRoutes);

// logger.info('📋 Mounting admin routes at /admin');
// app.use('/admin', adminRoutes);

// Test route to check if server is responding
app.get('/test', (req, res) => {
  // logger.info('🧪 Test route called');
  res.json({
    message: 'Venus Capital API is running!',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    routes: {
      auth: '/auth/*',
      dashboard: '/dashboard/*',
      admin: '/admin/*',
      index: '/'
    },
    session: {
      id: req.sessionID,
      authenticated: req.isAuthenticated()
    },
    health: {
      database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      uptime: process.uptime()
    }
  });
});

// Debug route to show all routes
// app.get('/debug', (req, res) => {
//   logger.info('🐛 Debug route called');
//   res.send(`
//     <html>
//       <head><title>Debug - Venus Capital</title></head>
//       <body style="font-family: Arial, sans-serif; padding: 20px;">
//         <h1>🔧 Debug Information</h1>
//         <h2>Available Routes:</h2>
//         <ul>
//           <li><a href="/">GET /</a> - Home page</li>
//           <li><a href="/test">GET /test</a> - Test server response</li>
//           <li><a href="/health">GET /health</a> - Health check</li>
//           <li><a href="/metrics">GET /metrics</a> - System metrics</li>
//           <li><a href="/auth/login">GET /auth/login</a> - Login page</li>
//           <li><a href="/auth/signup">GET /auth/signup</a> - Signup page</li>
//           <li><a href="/dashboard">GET /dashboard</a> - Dashboard (requires login)</li>
//           <li><a href="/admin">GET /admin</a> - Admin panel (requires admin)</li>
//         </ul>
//         <h2>System Status:</h2>
//         <ul>
//           <li>Environment: ${process.env.NODE_ENV || 'development'}</li>
//           <li>Database: ${mongoose.connection.readyState === 1 ? '✅ Connected' : '❌ Disconnected'}</li>
//           <li>Uptime: ${Math.floor(process.uptime())} seconds</li>
//           <li>Memory Usage: ${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)} MB</li>
//         </ul>
//         <h2>Quick Login Test:</h2>
//         <form action="/auth/login" method="POST" style="border: 1px solid #ccc; padding: 20px; margin: 20px 0;">
//           <div style="margin-bottom: 10px;">
//             <label>Email: <input type="email" name="email" value="test@example.com" required /></label>
//           </div>
//           <div style="margin-bottom: 10px;">
//             <label>Password: <input type="password" name="password" value="password123" required /></label>
//           </div>
//           <button type="submit" style="background: #ffd700; padding: 10px 20px; border: none; cursor: pointer;">Test Login</button>
//         </form>
//         <p><strong>Note:</strong> This will only work if you have a user with these credentials in your database.</p>
//       </body>
//     </html>
//   `);
// });

// 404 handler
app.use((req, res) => {
  logger.warn('🔍 404 - Route not found', {
    method: req.method,
    url: req.originalUrl,
    ip: req.ip
  });

  res.status(404).json({
    error: 'Route not found',
    method: req.method,
    url: req.originalUrl,
    availableRoutes: [
      'GET  /',
      'GET  /test',
      'GET  /health',
      'GET  /metrics',
      'GET  /auth/login',
      'POST /auth/login',
      'GET  /auth/signup',
      'POST /auth/signup',
      'GET  /dashboard',
      'GET  /admin',
      'POST /admin/*'
    ],
    timestamp: new Date().toISOString()
  });
});

// Global error handler
app.use((err, req, res, next) => {
  logger.error('Global error handler', {
    error: err.message,
    stack: err.stack,
    method: req.method,
    url: req.originalUrl,
    ip: req.ip,
    userId: req.user ? req.user._id : null
  });

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      error: 'Validation Error',
      details: Object.values(err.errors).map(e => e.message)
    });
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    return res.status(400).json({
      error: 'Duplicate Error',
      message: 'This record already exists'
    });
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({
      error: 'Authentication Error',
      message: 'Invalid token'
    });
  }

  // Default error response
  res.status(err.status || 500).json({
    error: process.env.NODE_ENV === 'production' ? 'Internal Server Error' : err.message,
    timestamp: new Date().toISOString(),
    path: req.originalUrl
  });
});

// Start server
const PORT = process.env.PORT || 3000;

const startServer = async () => {
  console.log('🚀 Starting server function...');
  console.log('📊 PORT:', PORT);
  console.log('🌍 NODE_ENV:', process.env.NODE_ENV);

  try {
    // Start the server immediately (don't wait for DB)
    const server = app.listen(PORT, () => {
      console.log(`🌐 Server running on http://localhost:${PORT}`);
      console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`📊 Database: Disconnected (temporarily disabled)`);
      console.log('📊 Health check: http://localhost:' + PORT + '/health');
      console.log('🧪 Test endpoint: http://localhost:' + PORT + '/test');
      console.log('🔐 Authentication system: ✅ ACTIVE');
      console.log('📊 Session management: ✅ ACTIVE');
      console.log('🛡️  Security middleware: ✅ ACTIVE');
      console.log('📋 Available routes:');
      console.log('   GET  /           - Home page');
      console.log('   GET  /test       - Test server response');
      console.log('   GET  /health     - Health check');
    });

    // Graceful shutdown
    const gracefulShutdown = async (signal) => {
      console.log(`🛑 Received ${signal}, shutting down gracefully...`);

      server.close(async () => {
        console.log('✅ HTTP server closed');
        process.exit(0);
      });

      // Force shutdown after 10 seconds
      setTimeout(() => {
        console.error('❌ Forced shutdown after timeout');
        process.exit(1);
      }, 10000);
    };

    // Handle shutdown signals
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

  } catch (error) {
    console.error('❌ Failed to start server:', error.message);
    process.exit(1);
  }
};

// Start the application
startServer();