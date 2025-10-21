// filepath: c:\Users\hygin\OneDrive\Desktop\my website\my-website\server-fixed.js
const express = require('express');
const path = require('path');
const session = require('express-session');
const flash = require('connect-flash');
const multer = require('multer');
const fs = require('fs');
const mongoose = require('mongoose');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});
const upload = multer({ storage: storage });

// In-memory data storage (fallback if MongoDB fails)
let users = [
  {
    id: 1,
    email: 'test@example.com',
    password: 'password123',
    balance: 10000,
    role: 'user',
    kycStatus: 'unverified',
    kycDocuments: []
  },
  {
    id: 2,
    email: 'admin@example.com',
    password: 'admin123',
    balance: 50000,
    role: 'admin',
    kycStatus: 'verified',
    kycDocuments: []
  }
];

let transactions = [];
let depositRequests = [];
let withdrawalRequests = [];

// MongoDB connection attempt
let mongoConnected = false;
mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/venus-capital', {
  serverSelectionTimeoutMS: 5000
}).then(() => {
  console.log('✅ MongoDB connected successfully');
  mongoConnected = true;
}).catch(err => {
  console.log('⚠️ MongoDB connection failed, using in-memory storage');
  console.log('Error:', err.message);
});

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use('/uploads', express.static('uploads'));

app.use(session({
  secret: process.env.SESSION_SECRET || 'default-secret',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false }
}));

app.use(flash());

// Set view engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Middleware to make user data available in templates
app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  res.locals.messages = req.flash();
  next();
});

// Authentication middleware
function requireAuth(req, res, next) {
  if (req.session.user) {
    return next();
  }
  res.redirect('/login');
}

function requireAdmin(req, res, next) {
  if (req.session.user && req.session.user.role === 'admin') {
    return next();
  }
  res.redirect('/login');
}

// Routes

// Home page
app.get('/', (req, res) => {
  res.render('index', { title: 'Venus Capital' });
});

// Login routes
app.get('/login', (req, res) => {
  res.render('login', { 
    title: 'Login',
    messages: req.flash()
  });
});

app.post('/login', (req, res) => {
  const { email, password } = req.body;
  const user = users.find(u => u.email === email && u.password === password);
  
  if (user) {
    req.session.user = user;
    req.flash('success', 'Login successful!');
    res.redirect('/dashboard');
  } else {
    req.flash('error', 'Invalid email or password');
    res.redirect('/login');
  }
});

// Signup routes
app.get('/signup', (req, res) => {
  res.render('signup', { 
    title: 'Signup',
    messages: req.flash()
  });
});

app.post('/signup', (req, res) => {
  const { email, password } = req.body;
  const existingUser = users.find(u => u.email === email);
  
  if (existingUser) {
    req.flash('error', 'Email already exists');
    return res.redirect('/signup');
  }
  
  const newUser = {
    id: users.length + 1,
    email,
    password,
    balance: 1000,
    role: 'user',
    kycStatus: 'unverified',
    kycDocuments: []
  };
  
  users.push(newUser);
  req.session.user = newUser;
  req.flash('success', 'Account created successfully!');
  res.redirect('/dashboard');
});

// Logout
app.get('/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/');
});

// Dashboard
app.get('/dashboard', requireAuth, (req, res) => {
  res.render('dashboard', { 
    title: 'Dashboard',
    user: req.session.user,
    transactions: transactions.filter(t => t.userId === req.session.user.id).slice(-5)
  });
});

// KYC submission
app.post('/kyc/submit', requireAuth, upload.fields([
  { name: 'idDocument', maxCount: 1 },
  { name: 'addressProof', maxCount: 1 },
  { name: 'selfie', maxCount: 1 }
]), (req, res) => {
  const user = users.find(u => u.id === req.session.user.id);
  if (user) {
    user.kycStatus = 'pending';
    user.kycDocuments = [
      req.files.idDocument ? req.files.idDocument[0].filename : null,
      req.files.addressProof ? req.files.addressProof[0].filename : null,
      req.files.selfie ? req.files.selfie[0].filename : null
    ].filter(Boolean);
  }
  req.flash('success', 'KYC documents submitted successfully!');
  res.redirect('/dashboard');
});

// Admin routes
app.get('/admin', requireAdmin, (req, res) => {
  res.render('admin/dashboard', { 
    title: 'Admin Dashboard',
    users: users,
    depositRequests: depositRequests,
    withdrawalRequests: withdrawalRequests
  });
});

// Admin KYC management
app.get('/admin/kyc', requireAdmin, (req, res) => {
  const pendingKyc = users.filter(u => u.kycStatus === 'pending');
  res.render('admin/kyc', { 
    title: 'KYC Management',
    pendingKyc: pendingKyc
  });
});

app.post('/admin/kyc/:userId/approve', requireAdmin, (req, res) => {
  const user = users.find(u => u.id === parseInt(req.params.userId));
  if (user) {
    user.kycStatus = 'verified';
  }
  res.redirect('/admin/kyc');
});

app.post('/admin/kyc/:userId/reject', requireAdmin, (req, res) => {
  const user = users.find(u => u.id === parseInt(req.params.userId));
  if (user) {
    user.kycStatus = 'rejected';
  }
  res.redirect('/admin/kyc');
});

// Deposit routes
app.get('/deposit', requireAuth, (req, res) => {
  res.render('deposit', { 
    title: 'Deposit Funds',
    user: req.session.user
  });
});

app.post('/deposit', requireAuth, (req, res) => {
  const { amount, cryptocurrency } = req.body;
  const newDeposit = {
    id: depositRequests.length + 1,
    userId: req.session.user.id,
    amount: parseFloat(amount),
    cryptocurrency,
    status: 'pending',
    createdAt: new Date()
  };
  depositRequests.push(newDeposit);
  req.flash('success', 'Deposit request submitted successfully!');
  res.redirect('/dashboard');
});

// Withdraw routes
app.get('/withdraw', requireAuth, (req, res) => {
  res.render('withdraw', { 
    title: 'Withdraw Funds',
    user: req.session.user
  });
});

app.post('/withdraw', requireAuth, (req, res) => {
  const { amount, walletAddress, cryptocurrency } = req.body;
  const user = users.find(u => u.id === req.session.user.id);
  
  if (user.balance < parseFloat(amount)) {
    req.flash('error', 'Insufficient balance');
    return res.redirect('/withdraw');
  }
  
  const newWithdrawal = {
    id: withdrawalRequests.length + 1,
    userId: req.session.user.id,
    amount: parseFloat(amount),
    walletAddress,
    cryptocurrency,
    status: 'pending',
    createdAt: new Date()
  };
  
  withdrawalRequests.push(newWithdrawal);
  req.flash('success', 'Withdrawal request submitted successfully!');
  res.redirect('/dashboard');
});

// Admin deposit management
app.post('/admin/deposit/:id/confirm', requireAdmin, (req, res) => {
  const deposit = depositRequests.find(d => d.id === parseInt(req.params.id));
  if (deposit) {
    deposit.status = 'confirmed';
    const user = users.find(u => u.id === deposit.userId);
    if (user) {
      user.balance += deposit.amount;
    }
  }
  res.redirect('/admin');
});

// Admin withdrawal management
app.post('/admin/withdraw/:id/confirm', requireAdmin, (req, res) => {
  const withdrawal = withdrawalRequests.find(w => w.id === parseInt(req.params.id));
  if (withdrawal) {
    withdrawal.status = 'confirmed';
    const user = users.find(u => u.id === withdrawal.userId);
    if (user) {
      user.balance -= withdrawal.amount;
    }
  }
  res.redirect('/admin');
});

// Investment routes
app.get('/crypto-plans', requireAuth, (req, res) => {
  res.render('crypto-plans', { 
    title: 'Crypto Investment Plans',
    user: req.session.user
  });
});

app.get('/real-estate-plans', requireAuth, (req, res) => {
  res.render('real-estate-plans', { 
    title: 'Real Estate Investment Plans',
    user: req.session.user
  });
});

// Profile routes
app.get('/profile', requireAuth, (req, res) => {
  res.render('profile', { 
    title: 'Profile',
    user: req.session.user
  });
});

// Transaction history
app.get('/transactions', requireAuth, (req, res) => {
  const userTransactions = transactions.filter(t => t.userId === req.session.user.id);
  res.render('transactions', { 
    title: 'Transaction History',
    user: req.session.user,
    transactions: userTransactions
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).render('404', { title: 'Page Not Found' });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Venus Capital server running on http://localhost:${PORT}`);
  console.log(`📊 Database: ${mongoConnected ? 'MongoDB' : 'In-memory storage'}`);
  console.log(`🔐 Authentication: ✅ Active`);
  console.log(`🛡️ Admin Panel: ✅ Active`);
  console.log(`💰 Transactions: ✅ Active`);
  console.log(`🔍 KYC System: ✅ Active`);
});

module.exports = app;