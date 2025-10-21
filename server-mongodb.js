const express = require('express');
const session = require('express-session');
const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const bcrypt = require('bcrypt');
const path = require('path');
const flash = require('connect-flash');
const mongoose = require('mongoose');
const winston = require('winston');
require('dotenv').config();

// Import MongoDB models
const User = require('./models/User');
const Transaction = require('./models/Transaction');
const DepositRequest = require('./models/DepositRequest');
const CryptoWallet = require('./models/CryptoWallet');
const WithdrawalRequest = require('./models/WithdrawalRequest');

const app = express();

// Logger setup
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'venus-capital-mongodb' },
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' })
  ]
});

if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.simple()
  }));
}

// MongoDB connection
async function connectMongoDB() {
  try {
    const mongoUri = process.env.MONGO_URI;
    if (!mongoUri) {
      throw new Error('MONGO_URI not found in environment variables');
    }

    logger.info('🔌 Connecting to MongoDB...');
    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      bufferCommands: false
    });

    logger.info('✅ MongoDB connected successfully', {
      database: mongoose.connection.db ? mongoose.connection.db.databaseName : 'unknown',
      host: mongoose.connection.host
    });

    return true;
  } catch (error) {
    logger.error('❌ MongoDB connection failed:', error);
    return false;
  }
}

// Initialize default data
async function initializeDefaultData() {
  try {
    logger.info('📋 Initializing default data...');

    // Create default admin user if it doesn't exist
    const existingAdmin = await User.findOne({ email: 'admin@venuscapital.com' });
    if (!existingAdmin) {
      const adminUser = new User({
        email: 'admin@venuscapital.com',
        password: 'admin123',
        role: 'admin'
      });
      await adminUser.save();
      logger.info('✅ Default admin user created');
    }

    // Create default test user if it doesn't exist
    const existingTestUser = await User.findOne({ email: 'test@example.com' });
    if (!existingTestUser) {
      const testUser = new User({
        email: 'test@example.com',
        password: 'test123',
        role: 'user'
      });
      await testUser.save();
      logger.info('✅ Default test user created');
    }

    // Create default crypto wallets if they don't exist
    const existingWallets = await CryptoWallet.countDocuments();
    if (existingWallets === 0) {
      const defaultWallets = [
        {
          cryptocurrency: 'bitcoin',
          name: 'Bitcoin (BTC)',
          symbol: 'BTC',
          walletAddress: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
          network: 'Bitcoin Network',
          isActive: true,
          minimumDeposit: 0.001,
          maximumDeposit: 10
        },
        {
          cryptocurrency: 'ethereum',
          name: 'Ethereum (ETH)',
          symbol: 'ETH',
          walletAddress: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
          network: 'ERC20',
          isActive: true,
          minimumDeposit: 0.01,
          maximumDeposit: 100
        },
        {
          cryptocurrency: 'usdt',
          name: 'Tether (USDT)',
          symbol: 'USDT',
          walletAddress: '0x8ba1f109551bD432803012645261768374161',
          network: 'ERC20',
          isActive: true,
          minimumDeposit: 1,
          maximumDeposit: 10000
        }
      ];

      await CryptoWallet.insertMany(defaultWallets);
      logger.info('✅ Default crypto wallets created');
    }

    logger.info('✅ Default data initialization completed');
  } catch (error) {
    logger.error('❌ Error initializing default data:', error);
  }
}

// Express configuration
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Session configuration
app.use(session({
  secret: process.env.SESSION_SECRET || 'your-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false } // Set to true in production with HTTPS
}));

app.use(flash());
app.use((req, res, next) => {
  res.locals.success = req.flash('success');
  res.locals.error = req.flash('error');
  next();
});

// Passport configuration
passport.use(new LocalStrategy({
  usernameField: 'email',
  passwordField: 'password'
}, async (email, password, done) => {
  try {
    const user = await User.findOne({ email });
    if (!user) {
      return done(null, false, { message: 'User not found' });
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return done(null, false, { message: 'Invalid password' });
    }

    return done(null, user);
  } catch (error) {
    return done(error);
  }
}));

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (error) {
    done(error);
  }
});

app.use(passport.initialize());
app.use(passport.session());

// Middleware to check authentication
function requireAuth(req, res, next) {
  if (req.isAuthenticated()) {
    return next();
  }
  res.redirect('/login');
}

// Routes
app.get('/', (req, res) => {
  res.render('index', {
    title: 'Venus Capital - Premium Investment Platform',
    user: req.user
  });
});

app.get('/login', (req, res) => {
  if (req.isAuthenticated()) {
    return res.redirect('/dashboard');
  }
  res.render('login', {
    title: 'Login - Venus Capital',
    error: req.flash('error')
  });
});

app.post('/login', passport.authenticate('local', {
  successRedirect: '/dashboard',
  failureRedirect: '/login',
  failureFlash: true
}));

app.get('/register', (req, res) => {
  res.render('signup', {
    title: 'Register - Venus Capital',
    error: req.flash('error')
  });
});

app.post('/register', async (req, res) => {
  try {
    const { email, password, confirmPassword } = req.body;

    if (password !== confirmPassword) {
      req.flash('error', 'Passwords do not match');
      return res.redirect('/register');
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      req.flash('error', 'User already exists');
      return res.redirect('/register');
    }

    const user = new User({ email, password });
    await user.save();

    req.flash('success', 'Registration successful! Please login.');
    res.redirect('/login');
  } catch (error) {
    logger.error('Registration error:', error);
    req.flash('error', 'Registration failed');
    res.redirect('/register');
  }
});

app.get('/dashboard', requireAuth, async (req, res) => {
  try {
    // Get user's recent transactions
    const recentTransactions = await Transaction.find({
      $or: [{ fromUser: req.user._id }, { toUser: req.user._id }]
    })
    .populate('fromUser', 'email')
    .populate('toUser', 'email')
    .sort({ createdAt: -1 })
    .limit(5);

    res.render('dashboard', {
      title: 'Dashboard - Venus Capital',
      user: req.user,
      recentTransactions
    });
  } catch (error) {
    logger.error('Dashboard error:', error);
    res.render('dashboard', {
      title: 'Dashboard - Venus Capital',
      user: req.user,
      recentTransactions: []
    });
  }
});

app.get('/transfer', requireAuth, (req, res) => {
  res.render('transfer', {
    title: 'Transfer Funds - Venus Capital',
    user: req.user
  });
});

app.post('/transfer', requireAuth, async (req, res) => {
  try {
    const { recipientAccount, amount, note } = req.body;
    const transferAmount = parseFloat(amount);

    // Validate amount
    if (isNaN(transferAmount) || transferAmount <= 0) {
      req.flash('error', 'Please enter a valid amount');
      return res.redirect('/transfer');
    }

    // Check user balance
    if (transferAmount > req.user.balance) {
      req.flash('error', 'Insufficient balance for this transfer');
      return res.redirect('/transfer');
    }

    // Find recipient by account number (assuming account number is email for now)
    const recipient = await User.findOne({ email: recipientAccount });
    if (!recipient) {
      req.flash('error', 'Recipient account not found');
      return res.redirect('/transfer');
    }

    // Prevent self-transfer
    if (recipient._id.toString() === req.user._id.toString()) {
      req.flash('error', 'You cannot transfer to your own account');
      return res.redirect('/transfer');
    }

    // Perform transfer
    await User.findByIdAndUpdate(req.user._id, {
      $inc: { balance: -transferAmount }
    });

    await User.findByIdAndUpdate(recipient._id, {
      $inc: { balance: transferAmount }
    });

    // Create transaction records
    const transactionRef = `TXN-${Date.now()}-${Math.floor(Math.random() * 1000000)}`;

    await Transaction.create({
      type: 'transfer_sent',
      fromUser: req.user._id,
      toUser: recipient._id,
      amount: transferAmount,
      description: `Transfer sent to ${recipient.email}`,
      status: 'completed',
      reference: `${transactionRef}-SENT`
    });

    await Transaction.create({
      type: 'transfer_received',
      fromUser: req.user._id,
      toUser: recipient._id,
      amount: transferAmount,
      description: `Transfer received from ${req.user.email}`,
      status: 'completed',
      reference: `${transactionRef}-RECV`
    });

    req.flash('success', `Successfully transferred $${transferAmount.toFixed(2)} to ${recipient.email}`);
    res.redirect('/transfer');
  } catch (error) {
    logger.error('Transfer error:', error);
    req.flash('error', 'Transfer failed. Please try again.');
    res.redirect('/transfer');
  }
});

app.get('/verify-account/:accountNumber', requireAuth, async (req, res) => {
  try {
    const { accountNumber } = req.params;

    if (!accountNumber || accountNumber.length !== 10 || !/^\d{10}$/.test(accountNumber)) {
      return res.json({ found: false, error: 'Invalid account number format' });
    }

    // For now, we'll use email as account identifier
    // In production, you'd have a separate accountNumber field
    const user = await User.findOne({ email: accountNumber }, 'email');

    if (user) {
      res.json({
        found: true,
        name: user.email,
        accountNumber: user.email
      });
    } else {
      res.json({ found: false });
    }
  } catch (error) {
    logger.error('Account verification error:', error);
    res.json({ found: false, error: 'Server error' });
  }
});

app.get('/transactions', requireAuth, async (req, res) => {
  try {
    const transactions = await Transaction.find({
      $or: [{ fromUser: req.user._id }, { toUser: req.user._id }]
    })
    .populate('fromUser', 'email')
    .populate('toUser', 'email')
    .sort({ createdAt: -1 })
    .limit(50);

    res.render('transactions', {
      title: 'Transactions - Venus Capital',
      user: req.user,
      transactions
    });
  } catch (error) {
    logger.error('Transactions error:', error);
    res.render('transactions', {
      title: 'Transactions - Venus Capital',
      user: req.user,
      transactions: []
    });
  }
});

app.get('/receive', requireAuth, (req, res) => {
  res.render('receive', {
    title: 'Receive Funds - Venus Capital',
    user: req.user
  });
});

app.post('/logout', (req, res) => {
  req.logout((err) => {
    if (err) {
      logger.error('Logout error:', err);
    }
    res.redirect('/');
  });
});

// Error handling
app.use((err, req, res, next) => {
  logger.error('Application error:', err);
  res.status(500).render('error', {
    title: 'Error - Venus Capital',
    error: process.env.NODE_ENV === 'development' ? err : 'Internal server error'
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).render('404', {
    title: 'Page Not Found - Venus Capital'
  });
});

// Graceful shutdown
process.on('SIGINT', async () => {
  logger.info('🛑 Received SIGINT, shutting down gracefully...');
  await mongoose.connection.close();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  logger.info('🛑 Received SIGTERM, shutting down gracefully...');
  await mongoose.connection.close();
  process.exit(0);
});

// Start server
const PORT = process.env.PORT || 3000;

// Connect to MongoDB first, then start server
connectMongoDB().then(async (connected) => {
  if (!connected) {
    logger.error('❌ Cannot start server without MongoDB connection');
    process.exit(1);
  }

  // Initialize default data
  await initializeDefaultData();

  app.listen(PORT, () => {
    logger.info('🚀 Venus Capital Server with MongoDB started!', {
      port: PORT,
      environment: process.env.NODE_ENV || 'development',
      mongodb: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
    });

    console.log(`🌐 http://localhost:${PORT}`);
    console.log(`🔐 Authentication: Enabled`);
    console.log(`🗄️  Database: MongoDB Connected`);
    console.log(`📊 Dashboard: Protected`);
    console.log(`🔧 Debug: http://localhost:${PORT}/debug`);
    console.log(`✅ All systems operational!`);
  });
}).catch((error) => {
  logger.error('❌ Failed to start server:', error);
  process.exit(1);
});

module.exports = app;
