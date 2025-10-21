const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const bcrypt = require('bcryptjs');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

// Session configuration
app.use(session({
  secret: process.env.SESSION_SECRET || 'fallback-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false } // Set to true in production with HTTPS
}));

// Passport configuration
app.use(passport.initialize());
app.use(passport.session());

// Set view engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Mock User model for testing
const User = {
  findById: (id) => Promise.resolve({
    _id: id,
    email: 'admin@venuscapital.com',
    username: 'admin',
    balance: 1000,
    totalDeposits: 500,
    save: () => Promise.resolve()
  }),
  findOne: (query) => {
    if (query.email === 'admin@venuscapital.com') {
      return Promise.resolve({
        _id: 'admin-user-id',
        email: 'admin@venuscapital.com',
        username: 'admin',
        password: '$2a$10$hashedpassword', // Mock hashed password
        balance: 1000,
        totalDeposits: 500
      });
    }
    return Promise.resolve(null);
  }
};

// Mock DepositRequest model
const DepositRequest = {
  find: () => Promise.resolve([
    {
      _id: 'req-1',
      user: { username: 'johndoe', email: 'john@example.com' },
      cryptocurrency: 'BTC',
      amount: 100.00,
      status: 'pending',
      createdAt: new Date(),
      save: () => Promise.resolve()
    },
    {
      _id: 'req-2',
      user: { username: 'janesmith', email: 'jane@example.com' },
      cryptocurrency: 'ETH',
      amount: 50.00,
      status: 'pending',
      createdAt: new Date(),
      save: () => Promise.resolve()
    }
  ]),
  findById: (id) => {
    const requests = {
      'req-1': {
        _id: 'req-1',
        user: { username: 'johndoe', email: 'john@example.com' },
        cryptocurrency: 'BTC',
        amount: 100.00,
        status: 'pending',
        createdAt: new Date(),
        save: () => Promise.resolve()
      },
      'req-2': {
        _id: 'req-2',
        user: { username: 'janesmith', email: 'jane@example.com' },
        cryptocurrency: 'ETH',
        amount: 50.00,
        status: 'pending',
        createdAt: new Date(),
        save: () => Promise.resolve()
      }
    };
    return Promise.resolve(requests[id] || null);
  }
};

// Mock Announcement model
const Announcement = {
  create: (data) => Promise.resolve(data)
};

// Passport Local Strategy
passport.use(new LocalStrategy({
  usernameField: 'email',
  passwordField: 'password'
}, async (email, password, done) => {
  try {
    const user = await User.findOne({ email });
    if (!user) {
      return done(null, false, { message: 'User not found' });
    }

    // For testing, accept any password for admin
    if (email === 'admin@venuscapital.com') {
      return done(null, user);
    }

    return done(null, false, { message: 'Invalid password' });
  } catch (error) {
    return done(error);
  }
}));

passport.serializeUser((user, done) => {
  done(null, user._id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (error) {
    done(error);
  }
});

// Authentication middleware
function isAuthenticated(req, res, next) {
  if (req.isAuthenticated()) {
    return next();
  }
  res.redirect('/auth/login');
}

// Routes
app.get('/', (req, res) => {
  res.redirect('/dashboard');
});

app.get('/auth/login', (req, res) => {
  res.render('login', { message: req.flash ? req.flash('error') : null });
});

app.post('/auth/login', passport.authenticate('local', {
  successRedirect: '/dashboard',
  failureRedirect: '/auth/login',
  failureFlash: true
}));

app.get('/dashboard', isAuthenticated, (req, res) => {
  res.render('dashboard', { user: req.user });
});

// Admin routes
app.get('/dashboard/admin/deposit-requests', isAuthenticated, async (req, res) => {
  if (req.user.email !== 'admin@venuscapital.com') {
    return res.status(403).send('Unauthorized');
  }

  try {
    const depositRequests = await DepositRequest.find();
    res.render('admin-deposit-requests', {
      user: req.user,
      depositRequests: depositRequests
    });
  } catch (error) {
    console.error('Error fetching deposit requests:', error);
    res.render('admin-deposit-requests', {
      user: req.user,
      depositRequests: []
    });
  }
});

app.post('/dashboard/admin/deposit-requests/:id/confirm', isAuthenticated, async (req, res) => {
  if (req.user.email !== 'admin@venuscapital.com') {
    return res.status(403).json({ success: false, message: 'Unauthorized access' });
  }

  try {
    const depositRequest = await DepositRequest.findById(req.params.id);
    if (!depositRequest) {
      return res.status(404).json({ success: false, message: 'Deposit request not found' });
    }

    if (depositRequest.status !== 'pending') {
      return res.status(400).json({ success: false, message: 'Request already processed' });
    }

    // Update deposit request
    depositRequest.status = 'confirmed';
    depositRequest.processedBy = req.user._id;
    depositRequest.processedAt = new Date();
    depositRequest.adminNote = req.body.adminNote || 'Deposit confirmed by admin';

    // Update user balance (mock)
    const user = await User.findById(depositRequest.user._id);
    if (user) {
      user.balance += depositRequest.amount;
      user.totalDeposits += depositRequest.amount;
    }

    await depositRequest.save();
    if (user) await user.save();

    // Create announcement (mock)
    await Announcement.create({
      type: 'deposit',
      username: user.username.substring(0, 3) + '***',
      amount: depositRequest.amount,
      currency: depositRequest.cryptocurrency.toUpperCase()
    });

    console.log(`✅ Deposit confirmed: ${depositRequest.amount} ${depositRequest.cryptocurrency} for user ${user.username}`);
    res.json({ success: true, message: 'Deposit confirmed successfully' });
  } catch (err) {
    console.error('❌ Error confirming deposit:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

app.post('/dashboard/admin/deposit-requests/:id/reject', isAuthenticated, async (req, res) => {
  if (req.user.email !== 'admin@venuscapital.com') {
    return res.status(403).json({ success: false, message: 'Unauthorized access' });
  }

  try {
    const depositRequest = await DepositRequest.findById(req.params.id);
    if (!depositRequest) {
      return res.status(404).json({ success: false, message: 'Deposit request not found' });
    }

    if (depositRequest.status !== 'pending') {
      return res.status(400).json({ success: false, message: 'Request already processed' });
    }

    // Update deposit request
    depositRequest.status = 'rejected';
    depositRequest.processedBy = req.user._id;
    depositRequest.processedAt = new Date();
    depositRequest.adminNote = req.body.adminNote || 'Deposit rejected by admin';

    await depositRequest.save();

    console.log(`❌ Deposit rejected: ${depositRequest.amount} ${depositRequest.cryptocurrency} for user ${depositRequest.user.username}`);
    res.json({ success: true, message: 'Deposit rejected successfully' });
  } catch (err) {
    console.error('❌ Error rejecting deposit:', err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    message: 'Server is running',
    timestamp: new Date().toISOString(),
    port: PORT
  });
});

// Start server
app.listen(PORT, () => {
  console.log('🚀 ============================================');
  console.log('✅ WORKING CONFIRM BUTTON TEST SERVER STARTED');
  console.log('🌐 Server URL: http://localhost:' + PORT);
  console.log('🔗 Health check: http://localhost:' + PORT + '/health');
  console.log('🔐 Login: http://localhost:' + PORT + '/auth/login');
  console.log('📊 Dashboard: http://localhost:' + PORT + '/dashboard');
  console.log('🎯 Admin Deposit Requests: http://localhost:' + PORT + '/dashboard/admin/deposit-requests');
  console.log('');
  console.log('📋 TEST CREDENTIALS:');
  console.log('   Email: admin@venuscapital.com');
  console.log('   Password: any password (mock authentication)');
  console.log('🚀 ============================================');
});
