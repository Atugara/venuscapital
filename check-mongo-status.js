const mongoose = require('mongoose');
const fs = require('fs');
require('dotenv').config();

const resultFile = 'mongo-status.txt';

// Clear previous results
if (fs.existsSync(resultFile)) {
  fs.unlinkSync(resultFile);
}

function writeResult(message) {
  console.log(message);
  fs.appendFileSync(resultFile, message + '\n');
}

writeResult('🔍 MongoDB Connection Status Check');
writeResult('==================================');
writeResult(`Timestamp: ${new Date().toISOString()}`);
writeResult('');

const mongoUri = process.env.MONGO_URI;
writeResult(`📍 MongoDB URI: ${mongoUri ? mongoUri.replace(/:([^:@]{4})[^:@]*@/, ':****@') : 'Not configured'}`);

if (!mongoUri) {
  writeResult('❌ STATUS: MONGO_URI not configured in .env file');
  writeResult('');
  writeResult('💡 SOLUTION: Add MONGO_URI=mongodb+srv://username:password@cluster.mongodb.net/database to .env');
  process.exit(1);
}

writeResult('⏳ Testing connection...');

mongoose.connect(mongoUri, {
  serverSelectionTimeoutMS: 10000,
  socketTimeoutMS: 45000,
  bufferCommands: false
})
.then(() => {
  writeResult('✅ STATUS: MongoDB connection SUCCESSFUL!');
  writeResult(`📊 Database: ${mongoose.connection.db.databaseName}`);
  writeResult(`🌐 Host: ${mongoose.connection.host}`);
  writeResult(`🔌 Port: ${mongoose.connection.port}`);
  writeResult(`🔗 Connection State: ${mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected'}`);

  return mongoose.disconnect();
})
.then(() => {
  writeResult('🔌 Disconnected successfully');
  writeResult('');
  writeResult('🎉 RESULT: MongoDB Atlas connection is WORKING!');
  writeResult('✅ Your Venus Capital app can connect to MongoDB Atlas');
})
.catch(error => {
  writeResult('❌ STATUS: MongoDB connection FAILED!');
  writeResult(`📝 Error: ${error.message}`);

  if (error.message.includes('authentication failed')) {
    writeResult('💡 CAUSE: Invalid username or password');
    writeResult('🔧 FIX: Check MongoDB Atlas credentials');
  } else if (error.message.includes('getaddrinfo ENOTFOUND')) {
    writeResult('💡 CAUSE: Invalid cluster URL or DNS resolution failed');
    writeResult('🔧 FIX: Verify cluster URL in MongoDB Atlas');
  } else if (error.message.includes('connection timed out')) {
    writeResult('💡 CAUSE: Network connectivity or firewall issue');
    writeResult('🔧 FIX: Check internet connection and firewall settings');
  } else if (error.message.includes('MongoServerError')) {
    writeResult('💡 CAUSE: MongoDB Atlas cluster issue');
    writeResult('🔧 FIX: Check cluster status in MongoDB Atlas dashboard');
  }

  writeResult('');
  writeResult('🎯 RESULT: MongoDB Atlas connection is NOT working');
  writeResult('❌ Your Venus Capital app cannot connect to MongoDB Atlas');
  writeResult('');
  writeResult('🚀 ALTERNATIVE: Use simple-auth-server-fixed.js for in-memory testing');
})
.finally(() => {
  writeResult('');
  writeResult(`Test completed at: ${new Date().toISOString()}`);
  process.exit(0);
});
