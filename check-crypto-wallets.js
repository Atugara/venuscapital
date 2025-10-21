const mongoose = require('mongoose');
const CryptoWallet = require('./models/CryptoWallet');
require('dotenv').config();

async function checkCryptoWallets() {
  try {
    console.log('🔄 Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGO_URI);

    const wallets = await CryptoWallet.find({});
    console.log(`📋 Found ${wallets.length} crypto wallets:`);

    if (wallets.length === 0) {
      console.log('⚠️  No crypto wallets found. Creating sample wallets...');

      const sampleWallets = [
        {
          cryptocurrency: 'ethereum',
          name: 'Ethereum (ETH)',
          symbol: 'ETH',
          walletAddress: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
          network: 'ERC20',
          minimumDeposit: 10,
          maximumDeposit: 100000,
          isActive: true
        },
        {
          cryptocurrency: 'bitcoin',
          name: 'Bitcoin (BTC)',
          symbol: 'BTC',
          walletAddress: 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
          network: 'Bitcoin Network',
          minimumDeposit: 50,
          maximumDeposit: 50000,
          isActive: true
        },
        {
          cryptocurrency: 'usdt',
          name: 'Tether (USDT)',
          symbol: 'USDT',
          walletAddress: '0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
          network: 'ERC20',
          minimumDeposit: 10,
          maximumDeposit: 100000,
          isActive: true
        }
      ];

      for (const wallet of sampleWallets) {
        const newWallet = new CryptoWallet(wallet);
        await newWallet.save();
        console.log(`✅ Created ${wallet.name}`);
      }

      console.log('🎉 Sample wallets created successfully!');
    } else {
      wallets.forEach((wallet, index) => {
        console.log(`${index + 1}. ${wallet.name} (${wallet.symbol}) - ${wallet.cryptocurrency} - ${wallet.isActive ? 'Active' : 'Inactive'}`);
      });
    }

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await mongoose.connection.close();
    console.log('🔌 Database connection closed');
  }
}

checkCryptoWallets();
