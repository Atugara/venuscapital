// filepath: c:\Users\hygin\OneDrive\Desktop\my website\my-website\server-crypto-plans-fix.js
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

// Crypto Plans Routes
app.get('/crypto-plans', requireAuth, async (req, res) => {
    try {
        // Seed crypto plans if none exist
        const planCount = await CryptoPlan.countDocuments();
        if (planCount === 0) {
            await seedCryptoPlans();
        }

        const plans = await CryptoPlan.find({ active: true }).sort({ createdAt: -1 });

        res.render('crypto-plans', {
            title: 'Venus Capital - Crypto Plans',
            plans: plans
        });
    } catch (error) {
        console.error('Crypto plans error:', error);
        res.status(500).send('Error loading crypto plans');
    }
});

// Investment submission
app.post('/invest', requireAuth, async (req, res) => {
    try {
        const { planId, amount, paymentMethod } = req.body;

        const plan = await CryptoPlan.findById(planId);
        if (!plan) {
            return res.json({ success: false, message: 'Plan not found' });
        }

        if (amount < plan.minInvestment || amount > plan.maxInvestment) {
            return res.json({
                success: false,
                message: `Investment amount must be between $${plan.minInvestment} and $${plan.maxInvestment}`
            });
        }

        const user = await User.findById(req.session.userId);
        if (user.balance < amount) {
            return res.json({ success: false, message: 'Insufficient balance' });
        }

        // Calculate expected return
        const returnRange = plan.expectedReturn.split('-');
        const minReturn = parseFloat(returnRange[0]);
        const maxReturn = parseFloat(returnRange[1]);
        const avgReturn = (minReturn + maxReturn) / 2;
        const durationMonths = parseInt(plan.duration.split(' ')[0]);
        const expectedReturn = amount * (avgReturn / 100) * (durationMonths / 12);

        // Calculate maturity date
        const maturityDate = new Date();
        maturityDate.setMonth(maturityDate.getMonth() + durationMonths);

        const investment = new Investment({
            userId: req.session.userId,
            planId: planId,
            amount: amount,
            paymentMethod: paymentMethod,
            expectedReturn: expectedReturn,
            maturityDate: maturityDate
        });

        await investment.save();

        // Update user balance
        user.balance -= amount;
        await user.save();

        res.json({
            success: true,
            message: 'Investment submitted successfully',
            investmentId: investment._id
        });
    } catch (error) {
        console.error('Investment error:', error);
        res.json({ success: false, message: 'Investment failed. Please try again.' });
    }
});

// Admin Routes
app.get('/admin', requireAdmin, (req, res) => {
    res.render('admin/index', { title: 'Venus Capital - Admin Dashboard' });
});

// Seed function for crypto plans
async function seedCryptoPlans() {
    const plans = [
        {
            name: 'Bitcoin Starter Plan',
            description: 'Perfect for beginners looking to invest in Bitcoin with steady returns',
            duration: '6 months',
            expectedReturn: '15-25%',
            risk: 'Medium',
            minInvestment: 100,
            maxInvestment: 10000,
            premium: false,
            category: 'starter',
            features: [
                'Bitcoin staking rewards',
                'Portfolio tracking',
                'Basic support',
                'Monthly reports'
            ]
        },
        {
            name: 'Ethereum Premium Plan',
            description: 'Advanced Ethereum investment with DeFi integration and higher returns',
            duration: '12 months',
            expectedReturn: '25-40%',
            risk: 'Medium-High',
            minInvestment: 500,
            maxInvestment: 50000,
            premium: true,
            category: 'premium',
            features: [
                'DeFi yield farming',
                'VIP support',
                'Advanced analytics',
                'Priority withdrawals',
                'Exclusive webinars'
            ]
        },
        {
            name: 'USDT Stable Plan',
            description: 'Low-risk stablecoin investment with consistent returns',
            duration: '3 months',
            expectedReturn: '8-12%',
            risk: 'Low',
            minInvestment: 50,
            maxInvestment: 100000,
            premium: false,
            category: 'starter',
            features: [
                'Stable returns',
                'Instant liquidity',
                'Insurance coverage',
                '24/7 support'
            ]
        },
        {
            name: 'BNB Chain Plan',
            description: 'High-yield BNB investment with cross-chain opportunities',
            duration: '9 months',
            expectedReturn: '20-35%',
            risk: 'Medium-High',
            minInvestment: 200,
            maxInvestment: 25000,
            premium: false,
            category: 'starter',
            features: [
                'Cross-chain rewards',
                'BNB staking',
                'Trading fee discounts',
                'Portfolio diversification'
            ]
        },
        {
            name: 'Solana Growth Plan',
            description: 'Next-generation blockchain investment with explosive growth potential',
            duration: '18 months',
            expectedReturn: '30-50%',
            risk: 'High',
            minInvestment: 300,
            maxInvestment: 30000,
            premium: true,
            category: 'premium',
            features: [
                'Solana ecosystem access',
                'NFT marketplace integration',
                'Validator rewards',
                'Community governance'
            ]
        },
        {
            name: 'Cardano Smart Plan',
            description: 'Research-driven Cardano investment with smart contract integration',
            duration: '24 months',
            expectedReturn: '25-45%',
            risk: 'Medium-High',
            minInvestment: 150,
            maxInvestment: 20000,
            premium: false,
            category: 'starter',
            features: [
                'Smart contract rewards',
                'Research-backed strategy',
                'Long-term holding',
                'Educational resources'
            ]
        },
        {
            name: 'Polkadot Network Plan',
            description: 'Interoperability-focused investment in the Polkadot ecosystem',
            duration: '15 months',
            expectedReturn: '28-42%',
            risk: 'Medium-High',
            minInvestment: 250,
            maxInvestment: 35000,
            premium: true,
            category: 'premium',
            features: [
                'Parachain rewards',
                'Cross-chain staking',
                'Governance participation',
                'Network effects'
            ]
        },
        {
            name: 'Avalanche Speed Plan',
            description: 'High-performance Avalanche investment with fast transaction rewards',
            duration: '10 months',
            expectedReturn: '22-38%',
            risk: 'Medium-High',
            minInvestment: 180,
            maxInvestment: 28000,
            premium: false,
            category: 'starter',
            features: [
                'Fast transactions',
                'Subnet rewards',
                'DeFi integration',
                'Speed optimization'
            ]
        },
        {
            name: 'Chainlink Oracle Plan',
            description: 'Infrastructure investment in the leading oracle network',
            duration: '20 months',
            expectedReturn: '26-44%',
            risk: 'Medium',
            minInvestment: 220,
            maxInvestment: 32000,
            premium: true,
            category: 'premium',
            features: [
                'Oracle rewards',
                'LINK staking',
                'Data feed access',
                'Enterprise partnerships'
            ]
        },
        {
            name: 'Polygon Layer 2 Plan',
            description: 'Scalable Ethereum investment with Layer 2 optimization',
            duration: '14 months',
            expectedReturn: '24-40%',
            risk: 'Medium',
            minInvestment: 160,
            maxInvestment: 26000,
            premium: false,
            category: 'starter',
            features: [
                'Layer 2 rewards',
                'Gas optimization',
                'Cross-chain bridging',
                'Developer tools'
            ]
        }
    ];

    try {
        await CryptoPlan.insertMany(plans);
        console.log('✅ Crypto plans seeded successfully');
    } catch (error) {
        console.error('❌ Error seeding crypto plans:', error);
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
    console.log(`💰 Crypto Plans: http://localhost:${PORT}/crypto-plans`);
    console.log(`🔧 Admin Panel: http://localhost:${PORT}/admin`);
});