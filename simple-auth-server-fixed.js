const express = require('express');
console.log('🚀 Server file loaded and starting...');
const session = require('express-session');
const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const bcrypt = require('bcrypt');
const path = require('path');
const flash = require('connect-flash');
require('dotenv').config();

const app = express();

// In-memory user store (temporary solution until MongoDB is set up)
let users = [];
let userIdCounter = 1;

// In-memory crypto wallets store
let cryptoWallets = [
  {
    _id: 'wallet1',
    cryptocurrency: 'bitcoin',
    name: 'Bitcoin (BTC)',
    symbol: 'BTC',
    walletAddress: '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
    network: 'Bitcoin Network',
    isActive: true,
    minimumDeposit: 0.001,
    maximumDeposit: 10,
    createdAt: new Date(),
    updatedAt: new Date()
  },
  {
    _id: 'wallet2',
    cryptocurrency: 'ethereum',
    name: 'Ethereum (ETH)',
    symbol: 'ETH',
    walletAddress: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
    network: 'ERC20',
    isActive: true,
    minimumDeposit: 0.01,
    maximumDeposit: 100,
    createdAt: new Date(),
    updatedAt: new Date()
  },
  {
    _id: 'wallet3',
    cryptocurrency: 'usdt',
    name: 'Tether (USDT)',
    symbol: 'USDT',
    walletAddress: '0x8ba1f109551bD432803012645261768374161',
    network: 'ERC20',
    isActive: true,
    minimumDeposit: 10,
    maximumDeposit: 10000,
    createdAt: new Date(),
    updatedAt: new Date()
  },
  {
    _id: 'wallet4',
    cryptocurrency: 'bnb',
    name: 'Binance Coin (BNB)',
    symbol: 'BNB',
    walletAddress: '0x8894E0a0c962CB723c1976a4421c95949bE2D4E3',
    network: 'BEP20',
    isActive: true,
    minimumDeposit: 0.1,
    maximumDeposit: 500,
    createdAt: new Date(),
    updatedAt: new Date()
  },
  {
    _id: 'wallet5',
    cryptocurrency: 'litecoin',
    name: 'Litecoin (LTC)',
    symbol: 'LTC',
    walletAddress: 'LfmTjX2ZnTJr8w8Wn5NjK6q7j8R2P9L',
    network: 'Litecoin Network',
    isActive: true,
    minimumDeposit: 0.1,
    maximumDeposit: 1000,
    createdAt: new Date(),
    updatedAt: new Date()
  }
];

// In-memory deposit requests store
let depositRequests = [];
let depositRequestIdCounter = 1;

// In-memory withdrawal requests store
let withdrawalRequests = [];
let withdrawalRequestIdCounter = 1;

// User class for in-memory storage
class User {
  constructor(id, email, password, role = 'user', firstname = '', othername = '') {
    this.id = id;
    this.email = email.toLowerCase();
    this.password = password;
    this.firstname = firstname;
    this.othername = othername;
    this.role = role;
    this.createdAt = new Date();
    this.balance = 10000; // Default balance for demo purposes
    this.kycStatus = 'unverified'; // KYC status: 'unverified', 'pending', 'verified', 'rejected'
    this.kycDocuments = {
      idDocument: null,
      addressDocument: null,
      selfieDocument: null
    };
    this.kycInfo = {
      fullName: null,
      dateOfBirth: null,
      submittedAt: null,
      reviewedAt: null,
      reviewedBy: null
    };
  }

  async validPassword(password) {
    return await bcrypt.compare(password, this.password);
  }

  static async hashPassword(password) {
    return await bcrypt.hash(password, 10);
  }

  static hashPasswordSync(password) {
    return bcrypt.hashSync(password, 10);
  }

  static findOne(query) {
    if (query.email) {
      return users.find(user => user.email === query.email.toLowerCase());
    }
    if (query.id || query._id) {
      const id = query.id || query._id;
      return users.find(user => user.id === id);
    }
    return null;
  }

  static findById(id) {
    return users.find(user => user.id === id);
  }

  async save() {
    if (!this.id) {
      this.id = userIdCounter++;
    }
    const existingIndex = users.findIndex(user => user.id === this.id);
    if (existingIndex >= 0) {
      users[existingIndex] = this;
    } else {
      users.push(this);
    }
    return this;
  }
}

// Initialize default admin user (will be called after server starts)
function initializeAdminUser() {
  try {
    const adminExists = users.find(user => user.email === 'admin@venuscapital.com');
    if (!adminExists) {
      // Use synchronous bcrypt for initialization
      const saltRounds = 10;
      const hashedPassword = bcrypt.hashSync('admin123', saltRounds);
      const adminUser = new User(null, 'admin@venuscapital.com', hashedPassword, 'admin');
      adminUser.kycStatus = 'verified'; // Admin has verified KYC by default
      adminUser.save();
      console.log('✅ Default admin user created: admin@venuscapital.com / admin123');
    }
  } catch (error) {
    console.error('Error creating admin user:', error);
  }
}

// Initialize test user for testing purposes
function initializeTestUser() {
  try {
    const testUserExists = users.find(user => user.email === 'test@example.com');
    if (!testUserExists) {
      // Use synchronous bcrypt for initialization
      const hashedPassword = User.hashPasswordSync('test123');
      const testUser = new User(null, 'test@example.com', hashedPassword, 'user');
      testUser.kycStatus = 'unverified'; // Set default KYC status
      testUser.save();
      console.log('✅ Test user created: test@example.com / test123');
    }
  } catch (error) {
    console.error('Error creating test user:', error);
  }
}

// Passport configuration
passport.use(new LocalStrategy(
  { usernameField: 'email' },
  async (email, password, done) => {
    try {
      const user = await User.findOne({ email: email.toLowerCase() });
      if (!user) {
        return done(null, false, { message: 'No account found with this email address.' });
      }

      const isMatch = await user.validPassword(password);
      if (!isMatch) {
        return done(null, false, { message: 'Incorrect password.' });
      }

      return done(null, user);
    } catch (err) {
      return done(err);
    }
  }
));

passport.serializeUser((user, done) => {
  console.log('Serializing user:', { id: user.id, email: user.email });
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    console.log('Deserializing user with ID:', id);
    const user = await User.findById(id);
    console.log('Found user:', user ? { id: user.id, email: user.email } : 'null');
    done(null, user);
  } catch (err) {
    console.error('Deserialize error:', err);
    done(err);
  }
});

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

// Multer configuration for file uploads
const multer = require('multer');

// Configure storage for KYC documents
const kycStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/kyc/');
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, req.user.id + '-' + file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

// File filter for KYC documents
const kycFileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|pdf/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedTypes.test(file.mimetype);

  if (mimetype && extname) {
    return cb(null, true);
  } else {
    cb(new Error('Only image files (JPEG, JPG, PNG) and PDF files are allowed!'));
  }
};

// Multer upload configuration
const uploadKYC = multer({
  storage: kycStorage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter: kycFileFilter
}).fields([
  { name: 'idDocument', maxCount: 1 },
  { name: 'addressDocument', maxCount: 1 },
  { name: 'selfieDocument', maxCount: 1 }
]);

// Session configuration
app.use(session({
  secret: process.env.SESSION_SECRET || 'venuscapital-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 }
}));

// Flash messages middleware
app.use(flash());

// Passport middleware
app.use(passport.initialize());
app.use(passport.session());

// View engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Make user available in templates
app.use((req, res, next) => {
  res.locals.user = req.user;
  res.locals.isAuthenticated = req.isAuthenticated();
  next();
});

// Authentication middleware
const requireAuth = (req, res, next) => {
  if (req.isAuthenticated()) {
    return next();
  }
  res.redirect('/login');
};

// Routes
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/login', (req, res) => {
  if (req.isAuthenticated()) {
    return res.redirect('/dashboard');
  }
  res.render('login', {
    message: req.flash && req.flash('error') ? req.flash('error')[0] : null,
    title: 'Login - Venus Capital'
  });
});

app.post('/login', passport.authenticate('local', {
  successRedirect: '/dashboard',
  failureRedirect: '/login',
  failureFlash: true
}));

app.get('/signup', (req, res) => {
  if (req.isAuthenticated()) {
    return res.redirect('/dashboard');
  }
  res.render('signup', {
    message: req.flash && req.flash('error') ? req.flash('error')[0] : null,
    title: 'Signup - Venus Capital'
  });
});

app.post('/signup', async (req, res) => {
  try {
    const { firstname, othername, email, password, confirmPassword } = req.body;

    if (!firstname || !othername || !email || !password || !confirmPassword) {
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

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      req.flash('error', 'An account with this email already exists');
      return res.redirect('/signup');
    }

    const hashedPassword = await User.hashPassword(password);
    const user = new User(null, email.toLowerCase(), hashedPassword, 'user', firstname, othername);
    await user.save();

    console.log('User created:', { id: user.id, email: user.email, firstname: user.firstname, othername: user.othername });

    // Automatically log in the user after successful registration
    req.login(user, (err) => {
      if (err) {
        console.error('Auto-login error:', err);
        req.flash('success', 'Account created successfully! Please log in.');
        return res.redirect('/login');
      }
      console.log('Auto-login successful for user:', user.email);
      req.flash('success', 'Account created successfully! Welcome to Venus Capital.');
      res.redirect('/dashboard');
    });

  } catch (error) {
    console.error('Signup error:', error);
    req.flash('error', 'An error occurred during signup. Please try again.');
    res.redirect('/signup');
  }
});

// Forgot Password Routes
app.get('/forgot-password', (req, res) => {
  res.render('forgot-password', {
    title: 'Forgot Password - Venus Capital',
    message: req.flash('message'),
    messageType: req.flash('messageType')
  });
});

app.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      req.flash('message', 'Please enter your email address.');
      req.flash('messageType', 'danger');
      return res.redirect('/forgot-password');
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      // For security, don't reveal if email exists or not
      req.flash('message', 'If an account with that email exists, we have sent a password reset link.');
      req.flash('messageType', 'success');
      return res.redirect('/forgot-password');
    }

    // Generate a simple reset token (in production, use crypto.randomBytes)
    const resetToken = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    const resetExpires = Date.now() + 3600000; // 1 hour

    // Store reset token in user object (in production, use database)
    user.resetToken = resetToken;
    user.resetExpires = resetExpires;

    // Update user in memory
    const userIndex = users.findIndex(u => u.id === user.id);
    if (userIndex >= 0) {
      users[userIndex] = user;
    }

    // In a real application, send email with reset link
    // For demo purposes, show the reset link directly
    const resetLink = `http://localhost:3000/reset-password?token=${resetToken}`;

    req.flash('message', `Password reset link generated! Click here to reset: <a href="${resetLink}" style="color: #ffd700;">Reset Password</a>`);
    req.flash('messageType', 'success');
    res.redirect('/forgot-password');

  } catch (error) {
    console.error('Forgot password error:', error);
    req.flash('message', 'An error occurred. Please try again.');
    req.flash('messageType', 'danger');
    res.redirect('/forgot-password');
  }
});

app.get('/reset-password', (req, res) => {
  const { token } = req.query;

  if (!token) {
    req.flash('message', 'Invalid reset token.');
    req.flash('messageType', 'danger');
    return res.redirect('/forgot-password');
  }

  res.render('reset-password', {
    title: 'Reset Password - Venus Capital',
    token: token,
    message: req.flash('message'),
    messageType: req.flash('messageType')
  });
});

app.post('/reset-password', async (req, res) => {
  try {
    const { token, password, confirmPassword } = req.body;

    if (!token || !password || !confirmPassword) {
      req.flash('message', 'All fields are required.');
      req.flash('messageType', 'danger');
      return res.redirect(`/reset-password?token=${token}`);
    }

    if (password !== confirmPassword) {
      req.flash('message', 'Passwords do not match.');
      req.flash('messageType', 'danger');
      return res.redirect(`/reset-password?token=${token}`);
    }

    if (password.length < 6) {
      req.flash('message', 'Password must be at least 6 characters long.');
      req.flash('messageType', 'danger');
      return res.redirect(`/reset-password?token=${token}`);
    }

    // Find user with valid reset token
    const user = users.find(u => u.resetToken === token && u.resetExpires > Date.now());
    if (!user) {
      req.flash('message', 'Invalid or expired reset token.');
      req.flash('messageType', 'danger');
      return res.redirect('/forgot-password');
    }

    // Update password
    const hashedPassword = await User.hashPassword(password);
    user.password = hashedPassword;
    user.resetToken = null;
    user.resetExpires = null;

    // Update user in memory
    const userIndex = users.findIndex(u => u.id === user.id);
    if (userIndex >= 0) {
      users[userIndex] = user;
    }

    req.flash('message', 'Password reset successfully! You can now log in with your new password.');
    req.flash('messageType', 'success');
    res.redirect('/login');

  } catch (error) {
    console.error('Reset password error:', error);
    req.flash('message', 'An error occurred. Please try again.');
    req.flash('messageType', 'danger');
    res.redirect('/forgot-password');
  }
});

// KYC Submission Route
app.post('/kyc/submit', requireAuth, (req, res) => {
  uploadKYC(req, res, async function(err) {
    if (err) {
      console.error('KYC upload error:', err);
      req.flash('message', 'File upload error: ' + err.message);
      req.flash('messageType', 'danger');
      return res.redirect('/dashboard');
    }

    try {
      const user = await User.findById(req.user.id);
      if (!user) {
        req.flash('message', 'User not found');
        req.flash('messageType', 'danger');
        return res.redirect('/dashboard');
      }

      // Update user KYC information
      user.kycInfo.fullName = req.body.fullName;
      user.kycInfo.dateOfBirth = req.body.dateOfBirth;
      user.kycInfo.submittedAt = new Date();

      // Store file paths
      if (req.files) {
        if (req.files.idDocument && req.files.idDocument[0]) {
          user.kycDocuments.idDocument = req.files.idDocument[0].path;
        }
        if (req.files.addressDocument && req.files.addressDocument[0]) {
          user.kycDocuments.addressDocument = req.files.addressDocument[0].path;
        }
        if (req.files.selfieDocument && req.files.selfieDocument[0]) {
          user.kycDocuments.selfieDocument = req.files.selfieDocument[0].path;
        }
      }

      // Update KYC status to pending
      user.kycStatus = 'pending';

      // Save user
      await user.save();

      req.flash('message', 'KYC documents submitted successfully! Your application is under review.');
      req.flash('messageType', 'success');
      res.redirect('/dashboard');

    } catch (error) {
      console.error('KYC submission error:', error);
      req.flash('message', 'An error occurred while submitting your KYC documents. Please try again.');
      req.flash('messageType', 'danger');
      res.redirect('/dashboard');
    }
  });
});

// Protected routes
app.get('/dashboard', requireAuth, (req, res) => {
  res.render('dashboard', {
    title: 'Dashboard - Venus Capital',
    user: req.user,
    transactions: [] // Initialize empty transactions array
  });
});

// Menu item routes
app.get('/profile', requireAuth, (req, res) => {
  res.render('profile', {
    title: 'Profile - Venus Capital',
    user: req.user
  });
});

app.get('/settings', requireAuth, (req, res) => {
  res.render('settings', {
    title: 'Settings - Venus Capital',
    user: req.user
  });
});

app.get('/security', requireAuth, (req, res) => {
  res.render('security', {
    title: 'Security - Venus Capital',
    user: req.user
  });
});

app.get('/deposit', requireAuth, (req, res) => {
  res.render('deposit', {
    title: 'Deposit Funds - Venus Capital',
    user: req.user,
    cryptoWallets: cryptoWallets
  });
});

app.get('/withdraw', requireAuth, (req, res) => {
  res.render('withdraw', {
    title: 'Withdraw Funds - Venus Capital',
    user: req.user,
    cryptoWallets: cryptoWallets
  });
});

app.get('/transfer', requireAuth, (req, res) => {
  res.render('transfer', {
    title: 'Transfer Funds - Venus Capital',
    user: req.user
  });
});

// POST: Process Transfer
/*
app.post('/transfer', requireAuth, (req, res) => {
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

  // Find recipient by account number
  const recipient = users.find(u => u.accountNumber === recipientAccount);
  if (!recipient) {
    req.flash('error', 'Recipient account not found');
    return res.redirect('/transfer');
  }

  // Prevent self-transfer
  if (recipient.id === req.user.id) {
    req.flash('error', 'You cannot transfer to your own account');
    return res.redirect('/transfer');
  }

  // Perform transfer
  req.user.balance -= transferAmount;
  req.user.totalTransfers = (req.user.totalTransfers || 0) + transferAmount;
  recipient.balance += transferAmount;

  // Create transaction records
  const transactionRef = `TXN-${Date.now()}-${Math.floor(Math.random() * 1000000)}`;

  // Add transaction to user's history
  if (!req.user.transactions) req.user.transactions = [];
  if (!recipient.transactions) recipient.transactions = [];

  req.user.transactions.push({
    type: 'transfer_sent',
    amount: transferAmount,
    description: `Transfer sent to ${recipient.firstname} ${recipient.othername}`,
    reference: `${transactionRef}-SENT`,
    date: new Date(),
    recipientAccount: recipient.accountNumber,
    recipientName: `${recipient.firstname} ${recipient.othername}`
  });

  recipient.transactions.push({
    type: 'transfer_received',
    amount: transferAmount,
    description: `Transfer received from ${req.user.firstname} ${req.user.othername}`,
    reference: `${transactionRef}-RECV`,
    date: new Date(),
    senderAccount: req.user.accountNumber,
    senderName: `${req.user.firstname} ${req.user.othername}`
  });

  req.flash('success', `Successfully transferred $${transferAmount.toFixed(2)} to ${recipient.firstname} ${recipient.othername}`);
  res.redirect('/transfer');
});
*/

// POST: Process Deposit Request
app.post('/deposit', requireAuth, (req, res) => {
  const { cryptocurrency, amount, walletAddress, paymentProof } = req.body;
  const depositAmount = parseFloat(amount);

  // Validate amount
  if (isNaN(depositAmount) || depositAmount <= 0) {
    req.flash('error', 'Please enter a valid deposit amount');
    return res.redirect('/deposit');
  }

  // Find the selected cryptocurrency wallet
  const selectedWallet = cryptoWallets.find(wallet => wallet.cryptocurrency === cryptocurrency);
  if (!selectedWallet) {
    req.flash('error', 'Selected cryptocurrency is not supported');
    return res.redirect('/deposit');
  }

  // Validate minimum and maximum deposit amounts
  if (depositAmount < selectedWallet.minimumDeposit) {
    req.flash('error', `Minimum deposit amount is ${selectedWallet.minimumDeposit} ${selectedWallet.symbol}`);
    return res.redirect('/deposit');
  }

  if (depositAmount > selectedWallet.maximumDeposit) {
    req.flash('error', `Maximum deposit amount is ${selectedWallet.maximumDeposit} ${selectedWallet.symbol}`);
    return res.redirect('/deposit');
  }

  // Create deposit request
  const depositRequest = {
    id: depositRequestIdCounter++,
    userId: req.user.id,
    userEmail: req.user.email,
    userName: `${req.user.firstname} ${req.user.othername}`,
    cryptocurrency: cryptocurrency,
    symbol: selectedWallet.symbol,
    amount: depositAmount,
    walletAddress: selectedWallet.walletAddress,
    network: selectedWallet.network,
    userWalletAddress: walletAddress || '',
    paymentProof: paymentProof || '',
    status: 'pending', // pending, approved, rejected
    submittedAt: new Date(),
    reviewedAt: null,
    reviewedBy: null,
    notes: ''
  };

  // Save deposit request
  depositRequests.push(depositRequest);

  // Add to user's transaction history
  if (!req.user.transactions) req.user.transactions = [];
  req.user.transactions.push({
    type: 'deposit_pending',
    amount: depositAmount,
    description: `Deposit request for ${depositAmount} ${selectedWallet.symbol}`,
    reference: `DEP-${depositRequest.id}`,
    date: new Date(),
    status: 'pending'
  });

  req.flash('success', `Deposit request submitted successfully! Amount: ${depositAmount} ${selectedWallet.symbol}. Please send the payment to the provided wallet address.`);
  res.redirect('/deposit');
});

// POST: Process Withdrawal Request
app.post('/withdraw', requireAuth, (req, res) => {
  const { cryptocurrency, amount, walletAddress } = req.body;
  const withdrawalAmount = parseFloat(amount);

  // Validate amount
  if (isNaN(withdrawalAmount) || withdrawalAmount <= 0) {
    req.flash('error', 'Please enter a valid withdrawal amount');
    return res.redirect('/withdraw');
  }

  // Check user balance (simplified - in real app, check crypto balance)
  if (withdrawalAmount > req.user.balance) {
    req.flash('error', 'Insufficient balance for this withdrawal');
    return res.redirect('/withdraw');
  }

  // Find the selected cryptocurrency wallet
  const selectedWallet = cryptoWallets.find(wallet => wallet.cryptocurrency === cryptocurrency);
  if (!selectedWallet) {
    req.flash('error', 'Selected cryptocurrency is not supported');
    return res.redirect('/withdraw');
  }

  // Validate minimum withdrawal amount
  if (withdrawalAmount < selectedWallet.minimumDeposit) {
    req.flash('error', `Minimum withdrawal amount is ${selectedWallet.minimumDeposit} ${selectedWallet.symbol}`);
    return res.redirect('/withdraw');
  }

  // Create withdrawal request
  const withdrawalRequest = {
    id: withdrawalRequestIdCounter++,
    userId: req.user.id,
    userEmail: req.user.email,
    userName: `${req.user.firstname} ${req.user.othername}`,
    cryptocurrency: cryptocurrency,
    symbol: selectedWallet.symbol,
    amount: withdrawalAmount,
    userWalletAddress: walletAddress,
    network: selectedWallet.network,
    status: 'pending', // pending, approved, rejected, processing, completed
    submittedAt: new Date(),
    reviewedAt: null,
    reviewedBy: null,
    processedAt: null,
    transactionHash: null,
    notes: ''
  };

  // Save withdrawal request
  withdrawalRequests.push(withdrawalRequest);

  // Deduct from user balance immediately (in real app, this would happen after approval)
  req.user.balance -= withdrawalAmount;

  // Add to user's transaction history
  if (!req.user.transactions) req.user.transactions = [];
  req.user.transactions.push({
    type: 'withdrawal_pending',
    amount: withdrawalAmount,
    description: `Withdrawal request for ${withdrawalAmount} ${selectedWallet.symbol}`,
    reference: `WTH-${withdrawalRequest.id}`,
    date: new Date(),
    status: 'pending',
    walletAddress: walletAddress
  });

  req.flash('success', `Withdrawal request submitted successfully! Amount: ${withdrawalAmount} ${selectedWallet.symbol}. Your request will be processed within 24 hours.`);
  res.redirect('/withdraw');
});

// GET: Verify Account Number (for transfer form)
app.get('/verify-account/:accountNumber', requireAuth, (req, res) => {
  const { accountNumber } = req.params;

  if (!accountNumber || accountNumber.length !== 10 || !/^\d{10}$/.test(accountNumber)) {
    return res.json({ found: false, error: 'Invalid account number format' });
  }

  const user = users.find(u => u.accountNumber === accountNumber);
  if (user) {
    res.json({
      found: true,
      name: `${user.firstname} ${user.othername}`,
      accountNumber: user.accountNumber
    });
  } else {
    res.json({ found: false });
  }
});

app.get('/invest', requireAuth, (req, res) => {
  res.render('invest', {
    title: 'Invest - Venus Capital',
    user: req.user
  });
});

app.get('/crypto-plans', requireAuth, (req, res) => {
  const plans = [
    {
      _id: 'crypto-basic',
      name: 'Basic Plan',
      icon: '📊',
      minInvestment: 100,
      maxInvestment: 1000,
      returnRate: 0.05, // 5% weekly
      duration: 28, // 4 weeks
      description: 'Perfect for beginners looking to start their crypto investment journey'
    },
    {
      _id: 'crypto-premium',
      name: 'Premium Plan',
      icon: '🚀',
      minInvestment: 1000,
      maxInvestment: 5000,
      returnRate: 0.08, // 8% weekly
      duration: 56, // 8 weeks
      description: 'Advanced plan with higher returns for experienced investors'
    },
    {
      _id: 'crypto-elite',
      name: 'Elite Plan',
      icon: '👑',
      minInvestment: 5000,
      maxInvestment: 25000,
      returnRate: 0.12, // 12% weekly
      duration: 84, // 12 weeks
      description: 'Elite plan with maximum returns for high-volume investors'
    }
  ];

  res.render('crypto-plans', {
    title: 'Crypto Plans - Venus Capital',
    user: req.user,
    plans: plans
  });
});

app.get('/real-estate-plans', requireAuth, (req, res) => {
  const plans = [
    {
      _id: 'real-estate-starter',
      name: 'Urban Apartments Starter Plan',
      icon: '🏠',
      minInvestment: 500,
      maxInvestment: 5000,
      returnRate: 0.06, // 6% weekly
      duration: 52, // 52 weeks (1 year)
      description: 'Entry-level real estate investment with steady returns'
    },
    {
      _id: 'real-estate-professional',
      name: 'Luxury Condos Professional Plan',
      icon: '🏢',
      minInvestment: 5000,
      maxInvestment: 25000,
      returnRate: 0.10, // 10% weekly
      duration: 104, // 104 weeks (2 years)
      description: 'Professional plan for serious real estate investors'
    },
    {
      _id: 'real-estate-vip',
      name: 'Penthouse VIP Plan',
      icon: '🏰',
      minInvestment: 25000,
      maxInvestment: 100000,
      returnRate: 0.15, // 15% weekly
      duration: 156, // 156 weeks (3 years)
      description: 'VIP plan with premium returns and exclusive properties'
    }
  ];

  res.render('real-estate-plans', {
    title: 'Real Estate Plans - Venus Capital',
    user: req.user,
    plans: plans
  });
});

// GET: Receive Funds Page
app.get('/receive', requireAuth, (req, res) => {
  res.render('receive', {
    title: 'Receive Funds - Venus Capital',
    user: req.user
  });
});

app.get('/support', requireAuth, (req, res) => {
  res.render('support', {
    title: 'Support - Venus Capital',
    user: req.user
  });
});

app.get('/transactions', requireAuth, (req, res) => {
  // Get user's transactions (in a real app, this would come from a database)
  const userTransactions = req.user.transactions || [];

  res.render('transactions', {
    title: 'Transactions - Venus Capital',
    user: req.user,
    transactions: userTransactions
  });
});

// New enhanced menu routes
app.get('/current-investments', requireAuth, (req, res) => {
  res.render('current-investments', {
    title: 'Current Investments - Venus Capital',
    user: req.user
  });
});

app.get('/portfolio', requireAuth, (req, res) => {
  res.render('portfolio', {
    title: 'Portfolio - Venus Capital',
    user: req.user
  });
});

app.get('/reports', requireAuth, (req, res) => {
  res.render('reports', {
    title: 'Reports - Venus Capital',
    user: req.user
  });
});

app.get('/analytics', requireAuth, (req, res) => {
  res.render('analytics', {
    title: 'Analytics - Venus Capital',
    user: req.user
  });
});

app.get('/performance', requireAuth, (req, res) => {
  res.render('performance', {
    title: 'Performance - Venus Capital',
    user: req.user
  });
});

app.get('/calculator', requireAuth, (req, res) => {
  res.render('calculator', {
    title: 'Investment Calculator - Venus Capital',
    user: req.user
  });
});

app.get('/notifications', requireAuth, (req, res) => {
  res.render('notifications', {
    title: 'Notifications - Venus Capital',
    user: req.user
  });
});

app.get('/kyc', requireAuth, (req, res) => {
  console.log('KYC route accessed by user:', req.user ? req.user.email : 'no user');
  res.render('kyc', {
    title: 'KYC Verification - Venus Capital',
    user: req.user
  });
});

// Admin routes
app.get('/admin', requireAuth, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).send('Access denied');
  }
  res.render('admin/dashboard', {
    title: 'Admin Panel - Venus Capital',
    user: req.user
  });
});

// Admin Users Management
app.get('/admin/users', requireAuth, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).send('Access denied');
  }
  res.render('admin/users', {
    title: 'User Management - Venus Capital',
    user: req.user
  });
});

// Admin Deposits Management
app.get('/admin/deposits', requireAuth, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).send('Access denied');
  }
  res.render('admin/deposits', {
    title: 'Deposit Management - Venus Capital',
    user: req.user,
    cryptoWallets: cryptoWallets
  });
});

// Admin Withdrawals Management
app.get('/admin/withdrawals', requireAuth, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).send('Access denied');
  }
  res.render('admin/withdrawals', {
    title: 'Withdrawal Management - Venus Capital',
    user: req.user,
    cryptoWallets: cryptoWallets
  });
});

// Admin Crypto Plans Management
app.get('/admin/crypto-plans', requireAuth, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).send('Access denied');
  }
  res.render('admin/crypto-plans', {
    title: 'Crypto Plans Management - Venus Capital',
    user: req.user
  });
});

// Admin Real Estate Plans Management
app.get('/admin/real-estate-plans', requireAuth, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).send('Access denied');
  }
  res.render('admin/real-estate-plans', {
    title: 'Real Estate Plans Management - Venus Capital',
    user: req.user
  });
});

// Admin KYC Management
app.get('/admin/kyc', requireAuth, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).send('Access denied');
  }

  // Get users with pending KYC
  const pendingUsers = users.filter(u => u.kycStatus === 'pending');

  res.render('admin/kyc', {
    title: 'KYC Management - Venus Capital',
    user: req.user,
    pendingUsers: pendingUsers
  });
});

// Admin Documents Management
app.get('/admin/documents', requireAuth, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).send('Access denied');
  }
  res.render('admin/documents', {
    title: 'Document Management - Venus Capital',
    user: req.user
  });
});

// Admin Investment Plans Management
app.get('/admin/investment-plans', requireAuth, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).send('Access denied');
  }
  res.render('admin/investment-plans', {
    title: 'Investment Plans Management - Venus Capital',
    user: req.user
  });
});

// Admin Crypto Wallets Management
app.get('/admin/crypto-wallets', requireAuth, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).send('Access denied');
  }
  res.render('admin/crypto-wallets', {
    title: 'Crypto Wallets Management - Venus Capital',
    user: req.user,
    cryptoWallets: cryptoWallets
  });
});

// Admin API endpoints for user management
app.post('/admin/users/:id/delete', requireAuth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied' });
  }

  try {
    const userId = req.params.id;
    const userIndex = users.findIndex(user => user.id == userId);

    if (userIndex === -1) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Don't allow deleting admin users
    if (users[userIndex].role === 'admin') {
      return res.status(400).json({ error: 'Cannot delete admin user' });
    }

    users.splice(userIndex, 1);
    res.json({ success: true, message: 'User deleted successfully' });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/admin/users/:id/role', requireAuth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied' });
  }

  try {
    const userId = req.params.id;
    const { role } = req.body;
    const userIndex = users.findIndex(user => user.id == userId);

    if (userIndex === -1) {
      return res.status(404).json({ error: 'User not found' });
    }

    users[userIndex].role = role;
    res.json({ success: true, message: 'User role updated successfully' });
  } catch (error) {
    console.error('Update user role error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Admin KYC Approval/Rejection Routes
app.post('/admin/kyc/:userId/approve', requireAuth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied' });
  }

  try {
    const userId = req.params.userId;
    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    user.kycStatus = 'verified';
    user.kycInfo.reviewedAt = new Date();
    user.kycInfo.reviewedBy = req.user.id;
    await user.save();

    res.json({ success: true, message: 'KYC application approved successfully' });
  } catch (error) {
    console.error('KYC approval error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/admin/kyc/:userId/reject', requireAuth, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied' });
  }

  try {
    const userId = req.params.userId;
    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    user.kycStatus = 'rejected';
    user.kycInfo.reviewedAt = new Date();
    user.kycInfo.reviewedBy = req.user.id;
    await user.save();

    res.json({ success: true, message: 'KYC application rejected' });
  } catch (error) {
    console.error('KYC rejection error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/logout', (req, res) => {
  req.logout((err) => {
    if (err) console.error('Logout error:', err);
    res.redirect('/');
  });
});

app.get('/test', (req, res) => {
  res.json({
    message: 'Venus Capital Authenticated API is running!',
    timestamp: new Date().toISOString(),
    authenticated: req.isAuthenticated(),
    user: req.user ? { email: req.user.email, role: req.user.role } : null,
    session: {
      id: req.sessionID,
      authenticated: req.isAuthenticated()
    },
    users_count: users.length,
    database: 'In-Memory (MongoDB not connected)'
  });
});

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
          <li><a href="/kyc">GET /kyc</a> - KYC Verification (Protected)</li>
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
          <li>Database: In-Memory Storage (${users.length} users)</li>
          <li>Environment: ${process.env.NODE_ENV || 'development'}</li>
        </ul>
        <h2>Registered Users: ${users.length}</h2>
        ${users.length > 0 ? users.map(user => `<li>${user.email} (${user.role})</li>`).join('') : '<li>No users registered yet</li>'}
      </body>
    </html>
  `);
});

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Venus Capital Authenticated Server running!`);
  console.log(`🌐 http://localhost:${PORT}`);
  console.log(`🔐 Authentication: Enabled`);
  console.log(`🗄️  Database: In-Memory Storage`);
  console.log(`📊 Dashboard: Protected`);
  console.log(`🔧 Debug: http://localhost:${PORT}/debug`);
  console.log(`✅ All systems operational!`);
  console.log(`💡 Note: Using in-memory storage until MongoDB is configured`);

  // Initialize admin user after server starts
  initializeAdminUser();
  initializeTestUser();
});
