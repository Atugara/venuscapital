#!/usr/bin/env node
console.log('🚀 Starting Venus Capital Authenticated Server...');

// Core modules
const fs = require('fs');
const path = require('path');

// Third-party modules
const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const passport = require('passport');
const flash = require('connect-flash');
const bcrypt = require('bcrypt');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

// Import models and config
const User = require('./models/User');
const passport = require('./config/passport');

const app = express();

// Trust proxy
app.set('trust proxy', 1);

// CORS configuration
app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:3001', 'http://localhost:3002'],
  credentials: true
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// Static files
app.use(express.static('public'));
app.use('/uploads', express.static('uploads'));

// View engine setup
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Session configuration
app.use(session({
  secret: process.env.SESSION_SECRET || 'venuscapital-secret-key-2024',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: false, // Set to true in production with HTTPS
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

// Global middleware to make user available in templates
app.use((req, res, next) => {
  res.locals.user = req.user;
  res.locals.isAuthenticated = req.isAuthenticated();
  next();
});

// MongoDB connection
const connectDB = async () => {
  try {
    const mongoURI = process.env.MONGO_URI || 'mongodb://localhost:27017/venuscapital';
    await mongoose.connect(mongoURI);
    console.log('✅ MongoDB connected successfully');
  } catch (error) {
    console.error('❌ MongoDB connection error:', error.message);
    console.log('⚠️  Continuing without database - some features may not work');
  }
};

connectDB();

// Authentication middleware
const requireAuth = (req, res, next) => {
  if (req.isAuthenticated()) {
    return next();
  }
  res.redirect('/login');
};

// Routes

// Home page
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Login page
app.get('/login', (req, res) => {
  if (req.isAuthenticated()) {
    return res.redirect('/dashboard');
  }
  res.render('login', {
    message: req.flash('error'),
    title: 'Login - Venus Capital'
  });
});

// Login action
app.post('/login', passport.authenticate('local', {
  successRedirect: '/dashboard',
  failureRedirect: '/login',
  failureFlash: true
}));

// Signup page
app.get('/signup', (req, res) => {
  if (req.isAuthenticated()) {
    return res.redirect('/dashboard');
  }
  res.render('signup', {
    message: req.flash('error'),
    title: 'Signup - Venus Capital'
  });
});

// Signup action
app.post('/signup', async (req, res) => {
  try {
    const { email, password, confirmPassword } = req.body;

    // Validation
    if (!email || !password || !confirmPassword) {
      req.flash('error', 'All fields are required');
      return res.redirect('/signup');
    }

    if (password !== confirmPassword) {
      req.flash('error', 'Passwords do not match');
      return res.redirect('/signup');
    }

    if (password.length < 6) {
      req.flash('error', 'Password must be at least 6 characters long');
      return res.redirect('/signup');
    }

    // Check if user exists
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      req.flash('error', 'An account with this email already exists');
      return res.redirect('/signup');
    }

    // Create new user
    const user = new User({
      email: email.toLowerCase(),
      password: password
    });

    await user.save();

    req.flash('success', 'Account created successfully! Please log in.');
    res.redirect('/login');

  } catch (error) {
    console.error('Signup error:', error);
    req.flash('error', 'An error occurred during signup. Please try again.');
    res.redirect('/signup');
  }
});

// Protected dashboard route
app.get('/dashboard', requireAuth, (req, res) => {
  res.render('dashboard', {
    title: 'Dashboard - Venus Capital',
    user: req.user
  });
});

// Profile page
app.get('/profile', requireAuth, (req, res) => {
  res.render('profile', {
    title: 'Profile - Venus Capital',
    user: req.user
  });
});

// Settings page
app.get('/settings', requireAuth, (req, res) => {
  res.render('settings', {
    title: 'Settings - Venus Capital',
    user: req.user
  });
});

// Security page
app.get('/security', requireAuth, (req, res) => {
  res.render('security', {
    title: 'Security - Venus Capital',
    user: req.user
  });
});

// Deposit page
app.get('/deposit', requireAuth, (req, res) => {
  res.render('deposit', {
    title: 'Deposit Funds - Venus Capital',
    user: req.user
  });
});

// Withdraw page
app.get('/withdraw', requireAuth, (req, res) => {
  res.render('withdraw', {
    title: 'Withdraw Funds - Venus Capital',
    user: req.user
  });
});

// Transfer page
app.get('/transfer', requireAuth, (req, res) => {
  res.render('transfer', {
    title: 'Transfer Funds - Venus Capital',
    user: req.user
  });
});

// Invest page
app.get('/invest', requireAuth, (req, res) => {
  res.render('invest', {
    title: 'Invest - Venus Capital',
    user: req.user
  });
});

// Crypto plans page
app.get('/crypto-plans', requireAuth, (req, res) => {
  res.render('crypto-plans', {
    title: 'Crypto Plans - Venus Capital',
    user: req.user
  });
});

// Real estate plans page
app.get('/real-estate-plans', requireAuth, (req, res) => {
  res.render('real-estate-plans', {
    title: 'Real Estate Plans - Venus Capital',
    user: req.user
  });
});

// Referral page
app.get('/referral', requireAuth, (req, res) => {
  res.render('referral', {
    title: 'Referral Program - Venus Capital',
    user: req.user
  });
});

// Support page
app.get('/support', requireAuth, (req, res) => {
  res.render('support', {
    title: 'Support - Venus Capital',
    user: req.user
  });
});

// Transactions page
app.get('/transactions', requireAuth, (req, res) => {
  res.render('transactions', {
    title: 'Transactions - Venus Capital',
    user: req.user
  });
});

// Admin page (protected)
app.get('/admin', requireAuth, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).render('error', {
      title: 'Access Denied',
      message: 'You do not have permission to access this page.',
      error: { status: 403 }
    });
  }
  res.render('admin/dashboard', {
    title: 'Admin Panel - Venus Capital',
    user: req.user
  });
});

// Logout
app.get('/logout', (req, res) => {
  req.logout((err) => {
    if (err) {
      console.error('Logout error:', err);
    }
    res.redirect('/');
  });
});

// Test route
app.get('/test', (req, res) => {
  res.json({
    message: 'Venus Capital Authenticated API is running!',
    timestamp: new Date().toISOString(),
    authenticated: req.isAuthenticated(),
    user: req.user ? { email: req.user.email, role: req.user.role } : null,
    session: {
      id: req.sessionID,
      authenticated: req.isAuthenticated()
    }
  });
});

// Debug route
app.get('/debug', (req, res) => {
  res.send(`
    <html>
      <head><title>Venus Capital - Debug</title></head>
      <body style="font-family: Arial, sans-serif; padding: 20px;">
        <h1>🔧 Debug Information</h1>
        <h2>Server Status: ✅ RUNNING</h2>
        <h2>Authentication Status:</h2>
        <ul>
          <li>Authenticated: ${req.isAuthenticated() ? 'Yes' : 'No'}</li>
          <li>User: ${req.user ? req.user.email : 'None'}</li>
          <li>Session ID: ${req.sessionID}</li>
        </ul>
        <h2>Available Routes:</h2>
        <ul>
          <li><a href="/">GET /</a> - Home page</li>
          <li><a href="/login">GET /login</a> - Login page</li>
          <li><a href="/signup">GET /signup</a> - Signup page</li>
          <li><a href="/dashboard">GET /dashboard</a> - Dashboard (Protected)</li>
          <li><a href="/profile">GET /profile</a> - Profile (Protected)</li>
          <li><a href="/deposit">GET /deposit</a> - Deposit (Protected)</li>
          <li><a href="/withdraw">GET /withdraw</a> - Withdraw (Protected)</li>
          <li><a href="/transfer">GET /transfer</a> - Transfer (Protected)</li>
          <li><a href="/invest">GET /invest</a> - Invest (Protected)</li>
          <li><a href="/crypto-plans">GET /crypto-plans</a> - Crypto Plans (Protected)</li>
          <li><a href="/real-estate-plans">GET /real-estate-plans</a> - Real Estate (Protected)</li>
          <li><a href="/referral">GET /referral</a> - Referral (Protected)</li>
          <li><a href="/support">GET /support</a> - Support (Protected)</li>
          <li><a href="/transactions">GET /transactions</a> - Transactions (Protected)</li>
          <li><a href="/admin">GET /admin</a> - Admin Panel (Protected)</li>
          <li><a href="/logout">GET /logout</a> - Logout</li>
          <li><a href="/test">GET /test</a> - API Test</li>
        </ul>
        <h2>System Info:</h2>
        <ul>
          <li>Node Version: ${process.version}</li>
          <li>Platform: ${process.platform}</li>
          <li>Uptime: ${Math.floor(process.uptime())} seconds</li>
          <li>Database: ${mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected'}</li>
        </ul>
      </body>
    </html>
  `);
});

// 404 handler
app.use((req, res) => {
  res.status(404).render('error', {
    title: 'Page Not Found',
    message: 'The page you are looking for does not exist.',
    error: { status: 404 }
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).render('error', {
    title: 'Server Error',
    message: 'An internal server error occurred.',
    error: process.env.NODE_ENV === 'development' ? err : {}
  });
});

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Venus Capital Authenticated Server running!`);
  console.log(`🌐 http://localhost:${PORT}`);
  console.log(`🔐 Authentication: Enabled`);
  console.log(`🗄️  Database: ${mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected'}`);
  console.log(`📊 Dashboard: Protected`);
  console.log(`🔧 Debug: http://localhost:${PORT}/debug`);
  console.log(`✅ All systems operational!`);
});
