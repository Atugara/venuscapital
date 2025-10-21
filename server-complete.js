// filepath: c:\Users\hygin\OneDrive\Desktop\my website\my-website\server-complete.js
const express = require('express');
const path = require('path');
const session = require('express-session');
const flash = require('connect-flash');
const multer = require('multer');
const fs = require('fs');
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, 'uploads');
const kycDir = path.join(uploadsDir, 'kyc');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
if (!fs.existsSync(kycDir)) {
  fs.mkdirSync(kycDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname.includes('kyc')) {
      cb(null, kycDir);
    } else {
      cb(null, uploadsDir);
    }
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + file.originalname);
  }
});
const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|pdf/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only image files (JPEG, PNG) and PDF files are allowed!'));
    }
  }
});

// In-memory data storage (fallback if MongoDB fails)
let users = [
  {
    id: 1,
    email: 'test@example.com',
    password: '$2b$10$hashedpassword123',
    firstname: 'John',
    othername: 'Doe',
    balance: 10000,
    role: 'user',
    kycStatus: 'unverified',
    kycDocuments: [],
    createdAt: new Date()
  },
  {
    id: 2,
    email: 'admin@venuscapital.com',
    password: '$2b$10$hashedpassword123',
    firstname: 'Admin',
    othername: 'User',
    balance: 50000,
    role: 'admin',
    kycStatus: 'verified',
    kycDocuments: [],
    createdAt: new Date()
  }
];

let transactions = [];
let depositRequests = [];
let withdrawalRequests = [];
let transferRequests = [];

// Crypto Investment Plans (7 premium plans)
const cryptoPlans = [
  {
    id: 1,
    name: 'Bitcoin Starter Plan',
    description: 'Begin your crypto journey with Bitcoin',
    minInvestment: 100,
    maxInvestment: 10000,
    duration: '6 months',
    expectedReturn: '15-25%',
    risk: 'Medium',
    features: ['Bitcoin Mining', 'Staking Rewards', 'Portfolio Tracking'],
    premium: false
  },
  {
    id: 2,
    name: 'Ethereum Premium Plan',
    description: 'Advanced Ethereum investment with DeFi integration',
    minInvestment: 500,
    maxInvestment: 50000,
    duration: '12 months',
    expectedReturn: '20-35%',
    risk: 'Medium-High',
    features: ['DeFi Staking', 'Yield Farming', 'NFT Access', 'VIP Support'],
    premium: true
  },
  {
    id: 3,
    name: 'USDT Stable Plan',
    description: 'Low-risk stablecoin investment with guaranteed returns',
    minInvestment: 1000,
    maxInvestment: 100000,
    duration: '3 months',
    expectedReturn: '8-12%',
    risk: 'Low',
    features: ['Stable Returns', 'Liquidity Pool', 'Auto-Compounding'],
    premium: false
  },
  {
    id: 4,
    name: 'BNB Elite Plan',
    description: 'Binance Smart Chain ecosystem investment',
    minInvestment: 2000,
    maxInvestment: 200000,
    duration: '18 months',
    expectedReturn: '25-40%',
    risk: 'High',
    features: ['BSC Ecosystem', 'Launchpad Access', 'VIP Trading', 'Priority Support'],
    premium: true
  },
  {
    id: 5,
    name: 'Solana Growth Plan',
    description: 'High-growth Solana ecosystem investment',
    minInvestment: 1500,
    maxInvestment: 150000,
    duration: '24 months',
    expectedReturn: '30-50%',
    risk: 'High',
    features: ['Solana Staking', 'NFT Marketplace', 'DeFi Protocols', '24/7 Support'],
    premium: true
  },
  {
    id: 6,
    name: 'Cardano Innovation Plan',
    description: 'Research-driven Cardano investment',
    minInvestment: 800,
    maxInvestment: 80000,
    duration: '36 months',
    expectedReturn: '18-28%',
    risk: 'Medium',
    features: ['Research Reports', 'Governance Voting', 'Smart Contracts', 'Educational Resources'],
    premium: true
  },
  {
    id: 7,
    name: 'Polkadot Network Plan',
    description: 'Interoperability-focused investment',
    minInvestment: 3000,
    maxInvestment: 300000,
    duration: '30 months',
    expectedReturn: '22-38%',
    risk: 'Medium-High',
    features: ['Cross-Chain Access', 'Parachain Staking', 'Governance Rights', 'Technical Support'],
    premium: true
  },
  {
    id: 8,
    name: 'Avalanche Speed Plan',
    description: 'High-speed blockchain investment',
    minInvestment: 1200,
    maxInvestment: 120000,
    duration: '15 months',
    expectedReturn: '28-42%',
    risk: 'High',
    features: ['Sub-Second Transactions', 'DeFi Integration', 'Cross-Chain Bridge', 'Priority Access'],
    premium: true
  },
  {
    id: 9,
    name: 'Chainlink Oracle Plan',
    description: 'Blockchain oracle network investment',
    minInvestment: 2500,
    maxInvestment: 250000,
    duration: '20 months',
    expectedReturn: '20-35%',
    risk: 'Medium',
    features: ['Oracle Network', 'Data Feeds', 'Smart Contracts', 'Enterprise Support'],
    premium: true
  },
  {
    id: 10,
    name: 'Polygon Scaling Plan',
    description: 'Layer 2 scaling solution investment',
    minInvestment: 1000,
    maxInvestment: 100000,
    duration: '12 months',
    expectedReturn: '25-40%',
    risk: 'Medium-High',
    features: ['Layer 2 Solutions', 'Gas Optimization', 'NFT Marketplace', 'Developer Tools'],
    premium: true
  }
];

// Real Estate Investment Plans (15 premium plans)
const realEstatePlans = [
  {
    id: 1,
    name: 'Urban Apartments Starter',
    description: 'Entry-level urban apartment investment',
    minInvestment: 50000,
    maxInvestment: 200000,
    duration: '5 years',
    expectedReturn: '8-12%',
    risk: 'Low',
    location: 'City Center',
    type: 'Residential',
    features: ['Modern Amenities', 'Security System', 'Parking Space'],
    premium: false
  },
  {
    id: 2,
    name: 'Luxury Condos Premium',
    description: 'High-end luxury condominium investment',
    minInvestment: 200000,
    maxInvestment: 1000000,
    duration: '7 years',
    expectedReturn: '12-18%',
    risk: 'Medium',
    location: 'Downtown',
    type: 'Residential',
    features: ['Concierge Service', 'Fitness Center', 'Rooftop Terrace', 'Smart Home Tech'],
    premium: true
  },
  {
    id: 3,
    name: 'Commercial Office Elite',
    description: 'Prime commercial office space investment',
    minInvestment: 500000,
    maxInvestment: 5000000,
    duration: '10 years',
    expectedReturn: '10-15%',
    risk: 'Medium',
    location: 'Business District',
    type: 'Commercial',
    features: ['Prime Location', 'High Traffic', 'Modern Facilities', '24/7 Security'],
    premium: true
  },
  {
    id: 4,
    name: 'Suburban Villas Exclusive',
    description: 'Exclusive suburban villa investment',
    minInvestment: 300000,
    maxInvestment: 2000000,
    duration: '8 years',
    expectedReturn: '9-14%',
    risk: 'Low-Medium',
    location: 'Suburban Area',
    type: 'Residential',
    features: ['Large Plots', 'Garden Areas', 'Family Amenities', 'Community Pool'],
    premium: true
  },
  {
    id: 5,
    name: 'Retail Shopping Mall',
    description: 'Major shopping mall investment',
    minInvestment: 2000000,
    maxInvestment: 10000000,
    duration: '15 years',
    expectedReturn: '11-16%',
    risk: 'Medium',
    location: 'Commercial Hub',
    type: 'Commercial',
    features: ['Anchor Stores', 'Food Court', 'Entertainment Zone', 'Parking Garage'],
    premium: true
  },
  {
    id: 6,
    name: 'Beachfront Resort',
    description: 'Luxury beachfront resort investment',
    minInvestment: 1000000,
    maxInvestment: 5000000,
    duration: '12 years',
    expectedReturn: '13-20%',
    risk: 'Medium-High',
    location: 'Coastal Area',
    type: 'Hospitality',
    features: ['Ocean Views', 'Spa Facilities', 'Restaurant', 'Water Sports'],
    premium: true
  },
  {
    id: 7,
    name: 'Industrial Warehouse',
    description: 'Modern industrial warehouse investment',
    minInvestment: 800000,
    maxInvestment: 4000000,
    duration: '20 years',
    expectedReturn: '8-12%',
    risk: 'Low',
    location: 'Industrial Zone',
    type: 'Industrial',
    features: ['High Ceilings', 'Loading Docks', 'Security Systems', 'Modern Infrastructure'],
    premium: true
  },
  {
    id: 8,
    name: 'Student Housing Complex',
    description: 'University-area student housing investment',
    minInvestment: 1500000,
    maxInvestment: 8000000,
    duration: '25 years',
    expectedReturn: '9-13%',
    risk: 'Low-Medium',
    location: 'University Area',
    type: 'Residential',
    features: ['Study Areas', 'Laundry Facilities', 'Common Areas', 'Internet Included'],
    premium: true
  },
  {
    id: 9,
    name: 'Medical Office Building',
    description: 'Healthcare facility investment',
    minInvestment: 3000000,
    maxInvestment: 15000000,
    duration: '30 years',
    expectedReturn: '7-11%',
    risk: 'Low',
    location: 'Medical District',
    type: 'Healthcare',
    features: ['Medical Equipment', 'Parking', 'Accessibility', 'Emergency Systems'],
    premium: true
  },
  {
    id: 10,
    name: 'Data Center Facility',
    description: 'High-tech data center investment',
    minInvestment: 5000000,
    maxInvestment: 25000000,
    duration: '15 years',
    expectedReturn: '12-18%',
    risk: 'Medium',
    location: 'Tech Park',
    type: 'Technology',
    features: ['Redundant Power', 'Cooling Systems', 'Security', 'Fiber Connectivity'],
    premium: true
  },
  {
    id: 11,
    name: 'Luxury Hotel Resort',
    description: 'Five-star hotel resort investment',
    minInvestment: 8000000,
    maxInvestment: 40000000,
    duration: '20 years',
    expectedReturn: '14-22%',
    risk: 'Medium-High',
    location: 'Tourist Destination',
    type: 'Hospitality',
    features: ['5-Star Amenities', 'Conference Facilities', 'Fine Dining', 'Spa Services'],
    premium: true
  },
  {
    id: 12,
    name: 'Mixed-Use Development',
    description: 'Commercial and residential mixed-use project',
    minInvestment: 2500000,
    maxInvestment: 15000000,
    duration: '18 years',
    expectedReturn: '10-16%',
    risk: 'Medium',
    location: 'Urban Center',
    type: 'Mixed-Use',
    features: ['Retail Space', 'Office Towers', 'Residential Units', 'Public Spaces'],
    premium: true
  },
  {
    id: 13,
    name: 'Senior Living Community',
    description: 'Assisted living facility investment',
    minInvestment: 4000000,
    maxInvestment: 20000000,
    duration: '35 years',
    expectedReturn: '8-12%',
    risk: 'Low',
    location: 'Residential Area',
    type: 'Healthcare',
    features: ['Medical Staff', 'Recreation Areas', 'Dining Services', 'Transportation'],
    premium: true
  },
  {
    id: 14,
    name: 'Cold Storage Warehouse',
    description: 'Temperature-controlled storage facility',
    minInvestment: 2000000,
    maxInvestment: 10000000,
    duration: '25 years',
    expectedReturn: '9-14%',
    risk: 'Low-Medium',
    location: 'Logistics Hub',
    type: 'Industrial',
    features: ['Temperature Control', '24/7 Monitoring', 'Loading Facilities', 'Security Systems'],
    premium: true
  },
  {
    id: 15,
    name: 'Eco-Friendly Office Complex',
    description: 'Green building office investment',
    minInvestment: 6000000,
    maxInvestment: 30000000,
    duration: '22 years',
    expectedReturn: '11-17%',
    risk: 'Medium',
    location: 'Business Park',
    type: 'Commercial',
    features: ['LEED Certified', 'Solar Panels', 'Energy Efficient', 'Green Spaces'],
    premium: true
  },
  {
    id: 16,
    name: 'Marina Yacht Club',
    description: 'Luxury marina and yacht club investment',
    minInvestment: 3500000,
    maxInvestment: 18000000,
    duration: '28 years',
    expectedReturn: '12-19%',
    risk: 'Medium-High',
    location: 'Waterfront',
    type: 'Hospitality',
    features: ['Boat Slips', 'Clubhouse', 'Restaurant', 'Water Activities'],
    premium: true
  }
];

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

// User class for in-memory storage
class User {
  constructor(id, email, password, role = 'user', firstname = '', othername = '') {
    this.id = id;
    this.email = email;
    this.password = password;
    this.role = role;
    this.firstname = firstname;
    this.othername = othername;
    this.balance = 10000;
    this.kycStatus = 'unverified';
    this.kycDocuments = [];
    this.createdAt = new Date();
  }

  static hashPassword(password) {
    return bcrypt.hashSync(password, 10);
  }

  static verifyPassword(password, hash) {
    return bcrypt.compareSync(password, hash);
  }
}

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use('/uploads', express.static('uploads'));

app.use(session({
  secret: process.env.SESSION_SECRET || 'default-secret',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 }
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
  const user = users.find(u => u.email === email);

  if (user && User.verifyPassword(password, user.password)) {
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

app.post('/signup', async (req, res) => {
  try {
    const { firstname, othername, email, password, confirmPassword } = req.body;

    if (password !== confirmPassword) {
      req.flash('error', 'Passwords do not match');
      return res.redirect('/signup');
    }

    const existingUser = users.find(u => u.email === email);
    if (existingUser) {
      req.flash('error', 'Email already exists');
      return res.redirect('/signup');
    }

    const hashedPassword = User.hashPassword(password);
    const newUser = new User(null, email.toLowerCase(), hashedPassword, 'user', firstname, othername);
    newUser.id = users.length + 1;
    users.push(newUser);

    req.session.user = newUser;
    req.flash('success', 'Account created successfully!');
    res.redirect('/dashboard');
  } catch (error) {
    console.error('Signup error:', error);
    req.flash('error', 'An error occurred during signup');
    res.redirect('/signup');
  }
});

// Logout
app.get('/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/');
});

// Dashboard
app.get('/dashboard', requireAuth, (req, res) => {
  res.render('dashboard', {
    title: 'Dashboard - Venus Capital',
    user: req.session.user,
    transactions: transactions.filter(t => t.userId === req.session.user.id).slice(-5)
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

// Current Investments
app.get('/current-investments', requireAuth, (req, res) => {
  res.render('current-investments', {
    title: 'Current Investments',
    user: req.session.user
  });
});

// Portfolio
app.get('/portfolio', requireAuth, (req, res) => {
  res.render('portfolio', {
    title: 'Portfolio',
    user: req.session.user
  });
});

// Analytics
app.get('/analytics', requireAuth, (req, res) => {
  res.render('analytics', {
    title: 'Analytics',
    user: req.session.user
  });
});

// Reports
app.get('/reports', requireAuth, (req, res) => {
  res.render('reports', {
    title: 'Reports',
    user: req.session.user
  });
});

// Notifications
app.get('/notifications', requireAuth, (req, res) => {
  res.render('notifications', {
    title: 'Notifications',
    user: req.session.user
  });
});

// Settings
app.get('/settings', requireAuth, (req, res) => {
  res.render('settings', {
    title: 'Settings',
    user: req.session.user
  });
});

// Calculator
app.get('/calculator', requireAuth, (req, res) => {
  res.render('calculator', {
    title: 'Investment Calculator',
    user: req.session.user
  });
});

// Referral Program
app.get('/referral', requireAuth, (req, res) => {
  res.render('referral', {
    title: 'Referral Program',
    user: req.session.user
  });
});

// Performance
app.get('/performance', requireAuth, (req, res) => {
  res.render('performance', {
    title: 'Performance',
    user: req.session.user
  });
});

// Documents
app.get('/documents', requireAuth, (req, res) => {
  res.render('documents', {
    title: 'Documents',
    user: req.session.user
  });
});

// KYC routes
app.get('/kyc', requireAuth, (req, res) => {
  res.render('kyc', {
    title: 'KYC Verification',
    user: req.session.user
  });
});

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

// Deposit routes
app.get('/deposit', requireAuth, (req, res) => {
  res.render('deposit', {
    title: 'Deposit Funds',
    user: req.session.user
  });
});

app.post('/deposit', requireAuth, (req, res) => {
  const { amount, cryptocurrency } = req.body;
  const user = users.find(u => u.id === req.session.user.id);

  if (!user) {
    req.flash('error', 'User not found');
    return res.redirect('/deposit');
  }

  const numAmount = parseFloat(amount);
  if (isNaN(numAmount) || numAmount <= 0) {
    req.flash('error', 'Invalid amount');
    return res.redirect('/deposit');
  }

  // Validate cryptocurrency and amount limits
  const cryptoLimits = {
    'bitcoin': { min: 0.001, max: 10 },
    'ethereum': { min: 0.01, max: 100 },
    'usdt': { min: 100, max: 100000 },
    'bnb': { min: 0.1, max: 1000 },
    'litecoin': { min: 0.1, max: 1000 }
  };

  const selectedCrypto = cryptocurrency.toLowerCase();
  if (!cryptoLimits[selectedCrypto]) {
    req.flash('error', 'Invalid cryptocurrency selected');
    return res.redirect('/deposit');
  }

  const limits = cryptoLimits[selectedCrypto];
  if (numAmount < limits.min || numAmount > limits.max) {
    req.flash('error', `Amount must be between ${limits.min} and ${limits.max} ${cryptocurrency.toUpperCase()}`);
    return res.redirect('/deposit');
  }

  const newDeposit = {
    id: depositRequests.length + 1,
    userId: req.session.user.id,
    amount: numAmount,
    cryptocurrency: cryptocurrency.toUpperCase(),
    status: 'pending',
    createdAt: new Date(),
    walletAddress: generateWalletAddress(cryptocurrency)
  };

  depositRequests.push(newDeposit);

  // Add to transactions
  transactions.push({
    id: transactions.length + 1,
    userId: req.session.user.id,
    type: 'deposit',
    amount: numAmount,
    cryptocurrency: cryptocurrency.toUpperCase(),
    status: 'pending',
    description: `Deposit request for ${numAmount} ${cryptocurrency.toUpperCase()}`,
    createdAt: new Date()
  });

  req.flash('success', `Deposit request for ${numAmount} ${cryptocurrency.toUpperCase()} submitted successfully! Wallet: ${newDeposit.walletAddress}`);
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

  if (!user) {
    req.flash('error', 'User not found');
    return res.redirect('/withdraw');
  }

  const numAmount = parseFloat(amount);
  if (isNaN(numAmount) || numAmount <= 0) {
    req.flash('error', 'Invalid amount');
    return res.redirect('/withdraw');
  }

  if (user.balance < numAmount) {
    req.flash('error', 'Insufficient balance');
    return res.redirect('/withdraw');
  }

  // Validate minimum withdrawal amounts
  const minWithdrawals = {
    'bitcoin': 0.001,
    'ethereum': 0.01,
    'usdt': 50,
    'bnb': 0.1,
    'litecoin': 0.1
  };

  const selectedCrypto = cryptocurrency.toLowerCase();
  if (!minWithdrawals[selectedCrypto]) {
    req.flash('error', 'Invalid cryptocurrency selected');
    return res.redirect('/withdraw');
  }

  if (numAmount < minWithdrawals[selectedCrypto]) {
    req.flash('error', `Minimum withdrawal amount is ${minWithdrawals[selectedCrypto]} ${cryptocurrency.toUpperCase()}`);
    return res.redirect('/withdraw');
  }

  // Deduct from balance (simulated)
  user.balance -= numAmount;

  const newWithdrawal = {
    id: withdrawalRequests.length + 1,
    userId: req.session.user.id,
    amount: numAmount,
    walletAddress,
    cryptocurrency: cryptocurrency.toUpperCase(),
    status: 'pending',
    createdAt: new Date()
  };

  withdrawalRequests.push(newWithdrawal);

  // Add to transactions
  transactions.push({
    id: transactions.length + 1,
    userId: req.session.user.id,
    type: 'withdrawal',
    amount: numAmount,
    cryptocurrency: cryptocurrency.toUpperCase(),
    status: 'pending',
    description: `Withdrawal request for ${numAmount} ${cryptocurrency.toUpperCase()}`,
    createdAt: new Date()
  });

  req.flash('success', `Withdrawal request for ${numAmount} ${cryptocurrency.toUpperCase()} submitted successfully! Processing time: 24-48 hours`);
  res.redirect('/dashboard');
});

// Transfer routes
app.get('/transfer', requireAuth, (req, res) => {
  res.render('transfer', {
    title: 'Transfer Funds',
    user: req.session.user
  });
});

app.post('/transfer', requireAuth, (req, res) => {
  const { recipientAccount, amount } = req.body;
  const sender = users.find(u => u.id === req.session.user.id);
  const recipient = users.find(u => u.id === parseInt(recipientAccount));

  if (!sender) {
    req.flash('error', 'Sender not found');
    return res.redirect('/transfer');
  }

  const numAmount = parseFloat(amount);
  if (isNaN(numAmount) || numAmount <= 0) {
    req.flash('error', 'Invalid amount');
    return res.redirect('/transfer');
  }

  if (sender.balance < numAmount) {
    req.flash('error', 'Insufficient balance');
    return res.redirect('/transfer');
  }

  if (!recipient) {
    req.flash('error', 'Recipient not found');
    return res.redirect('/transfer');
  }

  if (sender.id === recipient.id) {
    req.flash('error', 'Cannot transfer to yourself');
    return res.redirect('/transfer');
  }

  // Process transfer
  sender.balance -= numAmount;
  recipient.balance += numAmount;

  // Add transactions for both parties
  transactions.push({
    id: transactions.length + 1,
    userId: sender.id,
    type: 'transfer',
    amount: numAmount,
    recipient: recipient.email,
    status: 'completed',
    description: `Transfer to ${recipient.email}`,
    createdAt: new Date()
  });

  transactions.push({
    id: transactions.length + 1,
    userId: recipient.id,
    type: 'transfer',
    amount: numAmount,
    sender: sender.email,
    status: 'received',
    description: `Transfer from ${sender.email}`,
    createdAt: new Date()
  });

  req.flash('success', `Successfully transferred $${numAmount.toLocaleString()} to ${recipient.email}`);
  res.redirect('/dashboard');
});

// Crypto plans
app.get('/crypto-plans', requireAuth, (req, res) => {
  res.render('crypto-plans', {
    title: 'Crypto Investment Plans',
    user: req.session.user,
    plans: cryptoPlans
  });
});

// Real estate plans
app.get('/real-estate-plans', requireAuth, (req, res) => {
  res.render('real-estate-plans', {
    title: 'Real Estate Investment Plans',
    user: req.session.user,
    plans: realEstatePlans
  });
});

// Invest page
app.get('/invest', requireAuth, (req, res) => {
  res.render('invest', {
    title: 'Invest',
    user: req.session.user,
    cryptoPlans: cryptoPlans,
    realEstatePlans: realEstatePlans
  });
});

// Support
app.get('/support', requireAuth, (req, res) => {
  res.render('support', {
    title: 'Support',
    user: req.session.user
  });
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
  }
  res.redirect('/admin');
});

// Admin user management
app.get('/admin/users', requireAdmin, (req, res) => {
  res.render('admin/users', {
    title: 'User Management',
    users: users
  });
});

app.post('/admin/users/:id/delete', requireAdmin, (req, res) => {
  const userId = parseInt(req.params.id);
  const userIndex = users.findIndex(u => u.id === userId);
  if (userIndex !== -1 && users[userIndex].role !== 'admin') {
    users.splice(userIndex, 1);
  }
  res.redirect('/admin/users');
});

app.post('/admin/users/:id/role', requireAdmin, (req, res) => {
  const user = users.find(u => u.id === parseInt(req.params.id));
  if (user && user.role !== 'admin') {
    user.role = user.role === 'user' ? 'admin' : 'user';
  }
  res.redirect('/admin/users');
});

// Admin crypto plans
app.get('/admin/crypto-plans', requireAdmin, (req, res) => {
  res.render('admin/crypto-plans', {
    title: 'Crypto Plans Management',
    plans: cryptoPlans
  });
});

// Admin real estate plans
app.get('/admin/real-estate-plans', requireAdmin, (req, res) => {
  res.render('admin/real-estate-plans', {
    title: 'Real Estate Plans Management',
    plans: realEstatePlans
  });
});

// Admin investment plans
app.get('/admin/investment-plans', requireAdmin, (req, res) => {
  res.render('admin/investment-plans', {
    title: 'Investment Plans Management',
    cryptoPlans: cryptoPlans,
    realEstatePlans: realEstatePlans
  });
});

// Admin documents
app.get('/admin/documents', requireAdmin, (req, res) => {
  res.render('admin/documents', {
    title: 'Document Management'
  });
});

// Admin analytics
app.get('/admin/analytics', requireAdmin, (req, res) => {
  res.render('admin/analytics', {
    title: 'Analytics'
  });
});

// Utility functions
function generateWalletAddress(cryptocurrency) {
  const addresses = {
    'BITCOIN': '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa',
    'ETHEREUM': '0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
    'USDT': '0x8ba1f109551bD432803012645261768374161',
    'BNB': 'bnb1u2kgp3v5tqgdh4kdq7fa4j3e6a7v3h2q5f8g9',
    'LITECOIN': 'ltc1q2kgp3v5tqgdh4kdq7fa4j3e6a7v3h2q5f8g9'
  };
  return addresses[cryptocurrency.toUpperCase()] || 'wallet-address-here';
}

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
  console.log(`📈 Investment Plans: ✅ Active (${cryptoPlans.length} Crypto, ${realEstatePlans.length} Real Estate)`);
});

module.exports = app;