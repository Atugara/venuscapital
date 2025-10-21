const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const bcrypt = require('bcrypt');
const path = require('path');

const app = express();

// User Schema
const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, default: 'user' },
  createdAt: { type: Date, default: Date.now }
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

// Method to check password
userSchema.methods.validPassword = function(password) {
  return bcrypt.compare(password, this.password);
};

const User = mongoose.model('User', userSchema);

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
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id);
    done(null, user);
  } catch (err) {
    done(err);
  }
});

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

// Session configuration
app.use(session({
  secret: 'venuscapital-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 }
}));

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
    message: req.flash('error'),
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
    message: req.flash('error'),
    title: 'Signup - Venus Capital'
  });
});

app.post('/signup', async (req, res) => {
  try {
    const { email, password, confirmPassword } = req.body;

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

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      req.flash('error', 'An account with this email already exists');
      return res.redirect('/signup');
    }

    const user = new User({ email: email.toLowerCase(), password });
    await user.save();

    req.flash('success', 'Account created successfully! Please log in.');
    res.redirect('/login');

  } catch (error) {
    console.error('Signup error:', error);
    req.flash('error', 'An error occurred during signup. Please try again.');
    res.redirect('/signup');
  }
});

// Protected routes
app.get('/dashboard', requireAuth, (req, res) => {
  res.render('dashboard', {
    title: 'Dashboard - Venus Capital',
    user: req.user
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
    user: req.user
  });
});

app.get('/withdraw', requireAuth, (req, res) => {
  res.render('withdraw', {
    title: 'Withdraw Funds - Venus Capital',
    user: req.user
  });
});

app.get('/transfer', requireAuth, (req, res) => {
  res.render('transfer', {
    title: 'Transfer Funds - Venus Capital',
    user: req.user
  });
});

app.get('/invest', requireAuth, (req, res) => {
  res.render('invest', {
    title: 'Invest - Venus Capital',
    user: req.user
  });
});

app.get('/crypto-plans', requireAuth, (req, res) => {
  res.render('crypto-plans', {
    title: 'Crypto Plans - Venus Capital',
    user: req.user
  });
});

app.get('/real-estate-plans', requireAuth, (req, res) => {
  res.render('real-estate-plans', {
    title: 'Real Estate Plans - Venus Capital',
    user: req.user
  });
});

app.get('/referral', requireAuth, (req, res) => {
  res.render('referral', {
    title: 'Referral Program - Venus Capital',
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
  res.render('transactions', {
    title: 'Transactions - Venus Capital',
    user: req.user
  });
});

app.get('/admin', requireAuth, (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).send('Access denied');
  }
  res.render('admin/dashboard', {
    title: 'Admin Panel - Venus Capital',
    user: req.user
  });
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
    }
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

// Connect to MongoDB
mongoose.connect('mongodb://localhost:27017/venuscapital', {
  useNewUrlParser: true,
  useUnifiedTopology: true
}).then(() => {
  console.log('✅ MongoDB connected successfully');
}).catch(err => {
  console.error('❌ MongoDB connection error:', err.message);
  console.log('⚠️  Continuing without database - some features may not work');
});

// Start server
const PORT = 3000;
app.listen(PORT, () => {
  console.log(`🚀 Venus Capital Authenticated Server running!`);
  console.log(`🌐 http://localhost:${PORT}`);
  console.log(`🔐 Authentication: Enabled`);
  console.log(`🗄️  Database: ${mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected'}`);
  console.log(`📊 Dashboard: Protected`);
  console.log(`🔧 Debug: http://localhost:${PORT}/debug`);
  console.log(`✅ All systems operational!`);
});
