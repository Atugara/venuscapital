const mongoose = require('mongoose');
const fs = require('fs');
require('dotenv').config();

const resultFile = 'connection-result.txt';

// Clear previous results
if (fs.existsSync(resultFile)) {
  fs.unlinkSync(resultFile);
}

function writeResult(message) {
  console.log(message);
  fs.appendFileSync(resultFile, message + '\n');
}

writeResult('🔍 MongoDB Connection Test');
writeResult('==========================');
writeResult(`Timestamp: ${new Date().toISOString()}`);
writeResult('');

const mongoUri = process.env.MONGO_URI;
writeResult(`📍 Connection URI: ${mongoUri ? mongoUri.replace(/:([^:@]{4})[^:@]*@/, ':****@') : 'Not configured'}`);

if (!mongoUri) {
  writeResult('❌ MONGO_URI not found in environment variables');
  process.exit(1);
}

writeResult('⏳ Attempting to connect to MongoDB Atlas...');

mongoose.connect(mongoUri, {
  serverSelectionTimeoutMS: 15000,
  socketTimeoutMS: 45000,
  bufferCommands: false
})
.then(() => {
  writeResult('✅ SUCCESS: Connected to MongoDB Atlas!');
  writeResult(`📊 Database: ${mongoose.connection.db.databaseName}`);
  writeResult(`🌐 Host: ${mongoose.connection.host}`);
  writeResult(`🔌 Port: ${mongoose.connection.port}`);
  writeResult(`🔗 Ready State: ${mongoose.connection.readyState}`);

  return mongoose.disconnect();
})
.then(() => {
  writeResult('🔌 Disconnected successfully');
  writeResult('');
  writeResult('🎉 MongoDB Atlas connection test PASSED!');
})
.catch(error => {
  writeResult('❌ FAILED: MongoDB connection error');
  writeResult(`📝 Error Message: ${error.message}`);
  writeResult(`📝 Error Code: ${error.code || 'Unknown'}`);

  if (error.message.includes('authentication failed')) {
    writeResult('💡 Issue: Authentication failed - check username/password');
  } else if (error.message.includes('getaddrinfo ENOTFOUND')) {
    writeResult('💡 Issue: DNS resolution failed - check cluster URL');
  } else if (error.message.includes('connection timed out')) {
    writeResult('💡 Issue: Connection timed out - check network/firewall');
  } else if (error.message.includes('MongoServerError')) {
    writeResult('💡 Issue: MongoDB server error - check cluster status');
  }

  writeResult('');
  writeResult('🔧 Troubleshooting Steps:');
  writeResult('1. Verify MongoDB Atlas cluster is running (not paused)');
  writeResult('2. Check network connectivity and firewall');
  writeResult('3. Verify IP whitelist in Atlas (0.0.0.0/0 for testing)');
  writeResult('4. Confirm username/password are correct');
  writeResult('5. Check if database exists or can be created');
})
.finally(() => {
  writeResult('');
  writeResult(`Test completed at: ${new Date().toISOString()}`);
  process.exit(0);
});
