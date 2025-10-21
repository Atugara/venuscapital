const express = require('express');
const session = require('express-session');
const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const bcrypt = require('bcrypt');
const path = require('path');
const flash = require('connect-flash');
const mongoose = require('mongoose');
require('dotenv').config();

console.log('🚀 Starting Venus Capital Authentication Server...');

const app = express();

// Database connection
console.log('📡 Connecting to MongoDB...');
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('✅ MongoDB Connected'))
  .catch(err => {
    console.error('❌ MongoDB Connection Error:', err);
    process.exit(1);
  });

// Basic setup
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Session setup
app.use(session({
    secret: process.env.SESSION_SECRET || 'fallback-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: { 
        secure: false,
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));

// Passport initialization
app.use(passport.initialize());
app.use(passport.session());
app.use(flash());

// User Model
const UserSchema = new mongoose.Schema({
    firstname: String,
    othername: String,
    email: { type: String, unique: true },
    password: String,
    role: { type: String, default: 'user' },
    balance: { type: Number, default: 10000 },
    createdAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', UserSchema);

// Passport config
passport.use(new LocalStrategy(
    { usernameField: 'email' },
    async (email, password, done) => {
        try {
            console.log(`🔐 Attempting login for email: ${email}`);
            const user = await User.findOne({ email: email.toLowerCase() });
            
            if (!user) {
                console.log('❌ User not found');
                return done(null, false, { message: 'Incorrect email.' });
            }

            const isMatch = await bcrypt.compare(password, user.password);
            if (!isMatch) {
                console.log('❌ Password incorrect');
                return done(null, false, { message: 'Incorrect password.' });
            }

            console.log('✅ Login successful');
            return done(null, user);
        } catch (err) {
            console.error('❌ Login error:', err);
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

// Auth Middleware
const requireAuth = (req, res, next) => {
    if (req.isAuthenticated()) {
        return next();
    }
    res.redirect('/login');
};

const requireAdmin = (req, res, next) => {
    if (req.isAuthenticated() && req.user.role === 'admin') {
        return next();
    }
    res.redirect('/login');
};

// Routes
app.get('/', (req, res) => {
    res.render('login', { 
        title: 'Venus Capital',
        user: req.user,
        messages: req.flash()
    });
});

app.get('/login', (req, res) => {
    if (req.isAuthenticated()) {
        return res.redirect('/dashboard');
    }
    res.render('login', { 
        title: 'Login - Venus Capital',
        messages: req.flash()
    });
});

app.post('/login', (req, res, next) => {
    passport.authenticate('local', (err, user, info) => {
        if (err) {
            console.error('Login error:', err);
            return next(err);
        }
        if (!user) {
            req.flash('error', info.message || 'Login failed');
            return res.redirect('/login');
        }
        req.logIn(user, (err) => {
            if (err) {
                console.error('Login error:', err);
                return next(err);
            }
            console.log(`✅ User ${user.email} logged in successfully`);
            return res.redirect('/dashboard');
        });
    })(req, res, next);
});

app.get('/signup', (req, res) => {
    if (req.isAuthenticated()) {
        return res.redirect('/dashboard');
    }
    res.render('signup', { 
        title: 'Sign Up - Venus Capital',
        messages: req.flash()
    });
});

app.post('/signup', async (req, res) => {
    try {
        const { firstname, othername, email, password, confirmPassword } = req.body;

        // Validation
        if (!firstname || !othername || !email || !password || !confirmPassword) {
            req.flash('error', 'All fields are required');
            return res.redirect('/signup');
        }

        if (password !== confirmPassword) {
            req.flash('error', 'Passwords do not match');
            return res.redirect('/signup');
        }

        if (password.length < 6) {
            req.flash('error', 'Password must be at least 6 characters');
            return res.redirect('/signup');
        }

        // Check existing user
        const existingUser = await User.findOne({ email: email.toLowerCase() });
        if (existingUser) {
            req.flash('error', 'Email already registered');
            return res.redirect('/signup');
        }

        // Create user
        const hashedPassword = await bcrypt.hash(password, 10);
        const user = new User({
            firstname,
            othername,
            email: email.toLowerCase(),
            password: hashedPassword
        });
        
        await user.save();
        console.log(`✅ New user created: ${user.email}`);

        // Auto login
        req.login(user, (err) => {
            if (err) {
                console.error('Auto-login error:', err);
                req.flash('success', 'Account created! Please log in.');
                return res.redirect('/login');
            }
            res.redirect('/dashboard');
        });

    } catch (error) {
        console.error('Signup error:', error);
        req.flash('error', 'Error creating account');
        res.redirect('/signup');
    }
});

app.get('/logout', (req, res) => {
    const email = req.user?.email;
    req.logout(() => {
        console.log(`✅ User ${email} logged out`);
        res.redirect('/login');
    });
});

app.get('/dashboard', requireAuth, (req, res) => {
    res.render('dashboard', {
        title: 'Dashboard - Venus Capital',
        user: req.user,
        transactions: []
    });
});

// Admin route (protected)
app.get('/admin', requireAdmin, async (req, res) => {
    try {
        // Provide safe defaults so the admin template can render without DB queries
        const stats = {
            totalUsers: await User.countDocuments().catch(() => 0),
            totalInvested: 0,
            activeInvestments: 0,
            totalBalance: await User.aggregate([{ $group: { _id: null, total: { $sum: '$balance' } } }]).then(r => (r[0] ? r[0].total : 0)).catch(() => 0),
            recentActivities: []
        };

        res.render('admin/index', {
            title: 'Admin Dashboard - Venus Capital',
            user: req.user,
            totalUsers: stats.totalUsers,
            totalInvested: stats.totalInvested,
            activeInvestments: stats.activeInvestments,
            totalBalance: stats.totalBalance,
            recentActivities: stats.recentActivities
        });
    } catch (err) {
        console.error('Error rendering admin dashboard:', err);
        res.status(500).send('Server error');
    }
});

// Minimal protected placeholders used by automated tests
app.get('/profile', requireAuth, (req, res) => {
    res.send(`<h1>Profile for ${req.user.email}</h1>`);
});

app.get('/deposit', requireAuth, (req, res) => {
    res.send(`<h1>Deposit Page</h1>`);
});

app.get('/withdraw', requireAuth, (req, res) => {
    res.send(`<h1>Withdraw Page</h1>`);
});

// Create default admin
async function createDefaultAdmin() {
    try {
        const adminExists = await User.findOne({ email: 'admin@venuscapital.com' });
        if (!adminExists) {
            const hashedPassword = await bcrypt.hash('admin123', 10);
            const adminUser = new User({
                firstname: 'Admin',
                othername: 'User',
                email: 'admin@venuscapital.com',
                password: hashedPassword,
                role: 'admin'
            });
            await adminUser.save();
            console.log('✅ Default admin created');
        }
    } catch (error) {
        console.error('Error creating admin:', error);
    }
}

// Create test user
async function createTestUser() {
    try {
        const testExists = await User.findOne({ email: 'test@example.com' });
        if (!testExists) {
            const hashedPassword = await bcrypt.hash('test123', 10);
            const testUser = new User({
                firstname: 'Test',
                othername: 'User',
                email: 'test@example.com',
                password: hashedPassword
            });
            await testUser.save();
            console.log('✅ Test user created');
        }
    } catch (error) {
        console.error('Error creating test user:', error);
    }
}

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, async () => {
    console.log(`\n🚀 Venus Capital running on http://localhost:${PORT}`);
    console.log('🔐 Authentication System: Active');
    console.log('📊 Session Management: Active');
    console.log('🔔 Flash Messages: Active');
    await createDefaultAdmin();
    await createTestUser();
    console.log('\n✅ Server ready for testing!');
    console.log('\n📝 Test Credentials:');
    console.log('   Admin: admin@venuscapital.com / admin123');
    console.log('   User:  test@example.com / test123\n');
});