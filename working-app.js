console.log('🚀 Starting Venus Capital server...');

const express = require('express');
const path = require('path');
const app = express();

console.log('📦 Express loaded successfully');

// Basic middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files
app.use(express.static('public'));
app.use('/uploads', express.static('uploads'));

// Set view engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Routes
app.get('/', (req, res) => {
  console.log('Home page accessed');
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/test', (req, res) => {
  console.log('Test endpoint accessed');
  res.json({
    message: 'Venus Capital server is running perfectly!',
    timestamp: new Date().toISOString(),
    status: 'healthy',
    version: '1.0.0'
  });
});

// Auth routes (serve static HTML files)
app.get('/login', (req, res) => {
  console.log('Login page accessed');
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

app.get('/signup', (req, res) => {
  console.log('Signup page accessed');
  res.sendFile(path.join(__dirname, 'public', 'signup.html'));
});

// Additional routes for navigation
app.get('/profile', (req, res) => {
  res.redirect('/dashboard');
});

app.get('/settings', (req, res) => {
  res.redirect('/dashboard');
});

app.get('/security', (req, res) => {
  res.redirect('/dashboard');
});

app.get('/deposit', (req, res) => {
  res.redirect('/dashboard');
});

app.get('/withdraw', (req, res) => {
  res.redirect('/dashboard');
});

app.get('/transfer', (req, res) => {
  res.redirect('/dashboard');
});

app.get('/invest', (req, res) => {
  res.redirect('/dashboard');
});

app.get('/crypto-plans', (req, res) => {
  res.redirect('/dashboard');
});

app.get('/real-estate-plans', (req, res) => {
  res.redirect('/dashboard');
});

app.get('/referral', (req, res) => {
  res.redirect('/dashboard');
});

app.get('/support', (req, res) => {
  res.redirect('/dashboard');
});

app.get('/transactions', (req, res) => {
  res.redirect('/dashboard');
});

app.get('/logout', (req, res) => {
  res.redirect('/');
});

// Dashboard route
app.get('/dashboard', (req, res) => {
  console.log('Dashboard page accessed');
  res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
});

// Admin route
app.get('/admin', (req, res) => {
  res.render('admin/dashboard', {
    title: 'Admin Panel'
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
        <h2>Available Routes:</h2>
        <ul>
          <li><a href="/">GET /</a> - Home page</li>
          <li><a href="/test">GET /test</a> - API test</li>
          <li><a href="/login">GET /login</a> - Login page</li>
          <li><a href="/signup">GET /signup</a> - Signup page</li>
          <li><a href="/dashboard">GET /dashboard</a> - Dashboard</li>
          <li><a href="/admin">GET /admin</a> - Admin panel</li>
          <li><a href="/profile">GET /profile</a> - Profile</li>
          <li><a href="/deposit">GET /deposit</a> - Deposit</li>
          <li><a href="/withdraw">GET /withdraw</a> - Withdraw</li>
          <li><a href="/transfer">GET /transfer</a> - Transfer</li>
          <li><a href="/invest">GET /invest</a> - Invest</li>
          <li><a href="/crypto-plans">GET /crypto-plans</a> - Crypto Plans</li>
          <li><a href="/real-estate-plans">GET /real-estate-plans</a> - Real Estate Plans</li>
          <li><a href="/referral">GET /referral</a> - Referral Program</li>
          <li><a href="/support">GET /support</a> - Support</li>
          <li><a href="/transactions">GET /transactions</a> - Transactions</li>
          <li><a href="/logout">GET /logout</a> - Logout</li>
        </ul>
        <h2>System Info:</h2>
        <ul>
          <li>Node Version: ${process.version}</li>
          <li>Platform: ${process.platform}</li>
          <li>Uptime: ${Math.floor(process.uptime())} seconds</li>
        </ul>
      </body>
    </html>
  `);
});

// 404 handler
app.use((req, res) => {
  res.status(404).send(`
    <html>
      <head><title>404 - Venus Capital</title></head>
      <body style="font-family: Arial, sans-serif; text-align: center; padding: 50px;">
        <h1>404 - Page Not Found</h1>
        <p>The page you're looking for doesn't exist.</p>
        <a href="/">Go Home</a>
      </body>
    </html>
  `);
});

// Start server
const PORT = 3000;
console.log(`🔧 Attempting to start server on port ${PORT}...`);
app.listen(PORT, () => {
  console.log(`🚀 Venus Capital server is running perfectly!`);
  console.log(`🌐 Server: http://localhost:${PORT}`);
  console.log(`🧪 Test: http://localhost:${PORT}/test`);
  console.log(`🔧 Debug: http://localhost:${PORT}/debug`);
  console.log(`📊 All systems operational!`);
});
