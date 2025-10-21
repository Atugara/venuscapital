// filepath: c:\Users\hygin\OneDrive\Desktop\my website\my-website\admin-dashboard-fix.js
const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const path = require('path');
const crypto = require('crypto');

// Initialize Express app
const app = express();

// Environment variables
const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb+srv://agberryazbab:HelloToday12@cluster0-project-alt.2gydm09.mongodb.net/authDemo?retryWrites=true&w=majority';
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(64).toString('hex');

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));

// Session configuration
app.use(session({
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({
        mongoUrl: MONGO_URI,
        collectionName: 'sessions'
    }),
    cookie: {
        secure: false, // Set to true in production with HTTPS
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));

// Connect to MongoDB
mongoose.connect(MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
})
.then(() => console.log('✅ Connected to MongoDB'))
.catch(err => console.error('❌ MongoDB connection error:', err));

// User Schema
const userSchema = new mongoose.Schema({
    firstname: { type: String, required: true },
    othername: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, default: 'user' },
    balance: { type: Number, default: 0 },
    kycStatus: { type: String, default: 'unverified' },
    createdAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);

// Investment Schema
const investmentSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    planId: { type: mongoose.Schema.Types.ObjectId, ref: 'CryptoPlan', required: true },
    amount: { type: Number, required: true },
    paymentMethod: { type: String, required: true },
    status: { type: String, default: 'pending' },
    expectedReturn: { type: Number },
    maturityDate: { type: Date },
    createdAt: { type: Date, default: Date.now }
});

const Investment = mongoose.model('Investment', investmentSchema);

// Crypto Plan Schema
const cryptoPlanSchema = new mongoose.Schema({
    name: { type: String, required: true },
    description: { type: String, required: true },
    duration: { type: String, required: true },
    expectedReturn: { type: String, required: true },
    risk: { type: String, required: true },
    minInvestment: { type: Number, required: true },
    maxInvestment: { type: Number, required: true },
    premium: { type: Boolean, default: false },
    category: { type: String, default: 'starter' },
    features: [{ type: String }],
    active: { type: Boolean, default: true },
    createdAt: { type: Date, default: Date.now }
});

const CryptoPlan = mongoose.model('CryptoPlan', cryptoPlanSchema);

// Middleware to check authentication
const requireAuth = (req, res, next) => {
    if (req.session.userId) {
        return next();
    }
    res.redirect('/login');
};

// Middleware to check admin role
const requireAdmin = (req, res, next) => {
    if (req.session.userId && req.session.role === 'admin') {
        return next();
    }
    res.status(403).send('Access denied. Admin role required.');
};

// Routes
app.get('/', (req, res) => {
    res.render('index', { title: 'Venus Capital - Home' });
});

app.get('/login', (req, res) => {
    res.render('login', { title: 'Venus Capital - Login' });
});

app.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const user = await User.findOne({ email });

        if (!user || user.password !== password) {
            return res.render('login', {
                title: 'Venus Capital - Login',
                error: 'Invalid email or password'
            });
        }

        req.session.userId = user._id;
        req.session.role = user.role;
        req.session.user = {
            firstname: user.firstname,
            othername: user.othername,
            email: user.email,
            balance: user.balance
        };

        res.redirect('/dashboard');
    } catch (error) {
        console.error('Login error:', error);
        res.render('login', {
            title: 'Venus Capital - Login',
            error: 'Login failed. Please try again.'
        });
    }
});

app.get('/register', (req, res) => {
    res.render('register', { title: 'Venus Capital - Register' });
});

app.post('/register', async (req, res) => {
    try {
        const { firstname, othername, email, password, confirmPassword } = req.body;

        if (password !== confirmPassword) {
            return res.render('register', {
                title: 'Venus Capital - Register',
                error: 'Passwords do not match'
            });
        }

        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.render('register', {
                title: 'Venus Capital - Register',
                error: 'Email already registered'
            });
        }

        const user = new User({
            firstname,
            othername,
            email,
            password
        });

        await user.save();

        req.session.userId = user._id;
        req.session.role = user.role;
        req.session.user = {
            firstname: user.firstname,
            othername: user.othername,
            email: user.email,
            balance: user.balance
        };

        res.redirect('/dashboard');
    } catch (error) {
        console.error('Registration error:', error);
        res.render('register', {
            title: 'Venus Capital - Register',
            error: 'Registration failed. Please try again.'
        });
    }
});

app.get('/dashboard', requireAuth, async (req, res) => {
    try {
        const user = await User.findById(req.session.userId);
        const investments = await Investment.find({ userId: req.session.userId })
            .populate('planId')
            .sort({ createdAt: -1 });

        res.render('dashboard', {
            title: 'Venus Capital - Dashboard',
            user: user,
            investments: investments
        });
    } catch (error) {
        console.error('Dashboard error:', error);
        res.status(500).send('Error loading dashboard');
    }
});

app.get('/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.error('Logout error:', err);
        }
        res.redirect('/');
    });
});

// FIXED ADMIN DASHBOARD ROUTE
app.get('/admin', requireAdmin, async (req, res) => {
    try {
        // Fetch all required data for admin dashboard
        const users = await User.find({}).sort({ createdAt: -1 });
        const totalUsers = users.length;

        const investments = await Investment.find({})
            .populate('userId')
            .populate('planId')
            .sort({ createdAt: -1 });

        const totalInvestments = investments.length;
        const totalInvested = investments.reduce((sum, inv) => sum + inv.amount, 0);

        const activeInvestments = investments.filter(inv => inv.status === 'active').length;

        // Calculate total balance across all users
        const allUsers = await User.find({});
        const totalBalance = allUsers.reduce((sum, user) => sum + (user.balance || 0), 0);

        // Get recent activities (last 10)
        const recentActivities = investments.slice(0, 10).map(inv => ({
            type: 'investment',
            title: `New investment by ${inv.userId ? inv.userId.firstname + ' ' + inv.userId.othername : 'Unknown User'}`,
            description: `Invested $${inv.amount.toLocaleString()} in ${inv.planId ? inv.planId.name : 'Unknown Plan'}`,
            time: new Date(inv.createdAt).toLocaleDateString(),
            amount: `$${inv.amount.toLocaleString()}`
        }));

        // Get user registration activities
        const recentUsers = users.slice(0, 5).map(user => ({
            type: 'user',
            title: `New user registered`,
            description: `${user.firstname} ${user.othername} joined Venus Capital`,
            time: new Date(user.createdAt).toLocaleDateString()
        }));

        // Combine and sort activities
        const allActivities = [...recentActivities, ...recentUsers]
            .sort((a, b) => new Date(b.time) - new Date(a.time))
            .slice(0, 15);

        res.render('admin/index', {
            title: 'Venus Capital - Admin Dashboard',
            users: users,
            totalUsers: totalUsers,
            totalInvestments: totalInvestments,
            totalInvested: totalInvested,
            activeInvestments: activeInvestments,
            totalBalance: totalBalance,
            recentActivities: allActivities,
            investments: investments
        });
    } catch (error) {
        console.error('Admin dashboard error:', error);
        res.status(500).send('Error loading admin dashboard');
    }
});

// Admin Users Management
app.get('/admin/users', requireAdmin, async (req, res) => {
    try {
        const users = await User.find({}).sort({ createdAt: -1 });
        res.render('admin/users', {
            title: 'Venus Capital - User Management',
            users: users
        });
    } catch (error) {
        console.error('Admin users error:', error);
        res.status(500).send('Error loading user management');
    }
});

// Admin KYC Management
app.get('/admin/kyc', requireAdmin, async (req, res) => {
    try {
        const users = await User.find({}).sort({ createdAt: -1 });
        // Mock KYC submissions for now
        const kycSubmissions = users.map((user, index) => ({
            id: user._id,
            user: user,
            status: index % 3 === 0 ? 'approved' : index % 3 === 1 ? 'pending' : 'rejected',
            submittedAt: user.createdAt,
            documents: [
                { name: 'ID Document', type: 'id', url: '#' },
                { name: 'Proof of Address', type: 'proof', url: '#' }
            ]
        }));

        res.render('admin/kyc', {
            title: 'Venus Capital - KYC Management',
            kycSubmissions: kycSubmissions
        });
    } catch (error) {
        console.error('Admin KYC error:', error);
        res.status(500).send('Error loading KYC management');
    }
});

// Admin Crypto Plans Management
app.get('/admin/crypto-plans', requireAdmin, async (req, res) => {
    try {
        const plans = await CryptoPlan.find({}).sort({ createdAt: -1 });
        res.render('admin/crypto-plans', {
            title: 'Venus Capital - Crypto Plans Management',
            plans: plans
        });
    } catch (error) {
        console.error('Admin crypto plans error:', error);
        res.status(500).send('Error loading crypto plans management');
    }
});

// Admin Real Estate Plans Management
app.get('/admin/real-estate-plans', requireAdmin, async (req, res) => {
    try {
        // Mock real estate plans for now
        const plans = [
            {
                id: 1,
                name: 'Luxury Condos',
                description: 'Premium condominium investments',
                location: 'Downtown Miami',
                expectedReturn: '12-18%',
                duration: '24 months',
                minInvestment: 50000,
                maxInvestment: 500000,
                premium: true,
                active: true,
                createdAt: new Date()
            },
            {
                id: 2,
                name: 'Commercial Plaza',
                description: 'High-traffic commercial property',
                location: 'Business District',
                expectedReturn: '15-22%',
                duration: '36 months',
                minInvestment: 100000,
                maxInvestment: 1000000,
                premium: true,
                active: true,
                createdAt: new Date()
            }
        ];

        res.render('admin/real-estate-plans', {
            title: 'Venus Capital - Real Estate Plans Management',
            plans: plans
        });
    } catch (error) {
        console.error('Admin real estate plans error:', error);
        res.status(500).send('Error loading real estate plans management');
    }
});

// Admin Documents Management
app.get('/admin/documents', requireAdmin, async (req, res) => {
    try {
        // Mock documents for now
        const documents = [
            {
                id: 1,
                name: 'Terms of Service',
                type: 'legal',
                size: 245760,
                uploadedAt: new Date(),
                url: '#'
            },
            {
                id: 2,
                name: 'Privacy Policy',
                type: 'legal',
                size: 198656,
                uploadedAt: new Date(),
                url: '#'
            }
        ];

        res.render('admin/documents', {
            title: 'Venus Capital - Document Management',
            documents: documents
        });
    } catch (error) {
        console.error('Admin documents error:', error);
        res.status(500).send('Error loading document management');
    }
});

// Admin Analytics
app.get('/admin/analytics', requireAdmin, async (req, res) => {
    try {
        const users = await User.find({});
        const investments = await Investment.find({});

        const analytics = {
            totalUsers: users.length,
            totalInvested: investments.reduce((sum, inv) => sum + inv.amount, 0),
            activeInvestments: investments.filter(inv => inv.status === 'active').length,
            totalBalance: users.reduce((sum, user) => sum + (user.balance || 0), 0),
            newUsers30d: users.filter(u => {
                const thirtyDaysAgo = new Date();
                thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
                return u.createdAt > thirtyDaysAgo;
            }).length,
            activeUsers: users.filter(u => u.balance > 0).length,
            verifiedUsers: users.filter(u => u.kycStatus === 'verified').length,
            conversionRate: 85,
            totalTransactions: investments.length,
            totalDeposits: investments.filter(inv => inv.paymentMethod === 'bank').length,
            totalWithdrawals: 0,
            transactionSuccessRate: 98,
            cryptoInvested: investments.reduce((sum, inv) => sum + inv.amount, 0) * 0.7,
            cryptoPlans: 10,
            cryptoAvgReturn: 28,
            realEstateInvested: investments.reduce((sum, inv) => sum + inv.amount, 0) * 0.3,
            realEstatePlans: 5,
            realEstateAvgReturn: 16,
            recentActivity: investments.slice(0, 10).map(inv => ({
                type: inv.paymentMethod === 'crypto' ? 'investment' : 'deposit',
                title: `Investment of $${inv.amount.toLocaleString()}`,
                description: `User invested in crypto plan`,
                time: new Date(inv.createdAt).toLocaleDateString(),
                amount: `$${inv.amount.toLocaleString()}`
            }))
        };

        res.render('admin/analytics', {
            title: 'Venus Capital - Analytics Dashboard',
            analytics: analytics
        });
    } catch (error) {
        console.error('Admin analytics error:', error);
        res.status(500).send('Error loading analytics');
    }
});

// Seed function for crypto plans
async function seedCryptoPlans() {
    const planCount = await CryptoPlan.countDocuments();
    if (planCount === 0) {
        const plans = [
            {
                name: 'Bitcoin Starter Plan',
                description: 'Perfect for beginners looking to invest in Bitcoin',
                duration: '6 months',
                expectedReturn: '15-25%',
                risk: 'Medium',
                minInvestment: 100,
                maxInvestment: 10000,
                premium: false,
                category: 'starter',
                features: ['Bitcoin staking', 'Portfolio tracking', 'Basic support']
            },
            {
                name: 'Ethereum Premium Plan',
                description: 'Advanced Ethereum investment with DeFi integration',
                duration: '12 months',
                expectedReturn: '25-40%',
                risk: 'Medium-High',
                minInvestment: 500,
                maxInvestment: 50000,
                premium: true,
                category: 'premium',
                features: ['DeFi yield farming', 'VIP support', 'Advanced analytics']
            }
        ];

        await CryptoPlan.insertMany(plans);
        console.log('✅ Crypto plans seeded');
    }
}

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(500).send('Something went wrong!');
});

// 404 handler
app.use((req, res) => {
    res.status(404).render('404', { title: 'Page Not Found' });
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 Venus Capital server running on port ${PORT}`);
    console.log(`📊 Visit: http://localhost:${PORT}`);
    console.log(`🔧 Admin Panel: http://localhost:${PORT}/admin`);
    console.log(`👤 Login: admin@venuscapital.com / admin123`);

    // Seed crypto plans
    seedCryptoPlans();
});