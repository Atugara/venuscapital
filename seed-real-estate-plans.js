const mongoose = require('mongoose');
const RealEstatePlan = require('../models/RealEstatePlan');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

const defaultRealEstatePlans = [
  {
    name: 'Urban Apartments',
    icon: '🏢',
    minInvestment: 5000,
    maxInvestment: 50000,
    returnRate: 0.06,
    duration: 180,
    description: 'Modern apartment complexes in growing urban areas',
    isActive: true,
    order: 1
  },
  {
    name: 'Suburban Homes',
    icon: '🏠',
    minInvestment: 25000,
    maxInvestment: 150000,
    returnRate: 0.08,
    duration: 240,
    description: 'Family homes in desirable suburban neighborhoods',
    isActive: true,
    order: 2
  },
  {
    name: 'Commercial Retail',
    icon: '🏪',
    minInvestment: 50000,
    maxInvestment: 300000,
    returnRate: 0.10,
    duration: 365,
    description: 'Retail spaces in high-traffic commercial districts',
    isActive: true,
    order: 3
  },
  {
    name: 'Office Buildings',
    icon: '🏢',
    minInvestment: 100000,
    maxInvestment: 500000,
    returnRate: 0.12,
    duration: 365,
    description: 'Modern office buildings in business districts',
    isActive: true,
    order: 4
  },
  {
    name: 'Luxury Condos',
    icon: '🏰',
    minInvestment: 75000,
    maxInvestment: 400000,
    returnRate: 0.14,
    duration: 365,
    description: 'High-end condominium properties with premium amenities',
    isActive: true,
    order: 5
  },
  {
    name: 'Industrial Warehouses',
    icon: '🏭',
    minInvestment: 150000,
    maxInvestment: 1000000,
    returnRate: 0.09,
    duration: 480,
    description: 'Industrial properties for logistics and manufacturing',
    isActive: true,
    order: 6
  },
  {
    name: 'Vacation Rentals',
    icon: '🏖️',
    minInvestment: 30000,
    maxInvestment: 200000,
    returnRate: 0.11,
    duration: 300,
    description: 'Holiday homes and vacation rental properties',
    isActive: true,
    order: 7
  },
  {
    name: 'Student Housing',
    icon: '🎓',
    minInvestment: 80000,
    maxInvestment: 600000,
    returnRate: 0.13,
    duration: 420,
    description: 'Purpose-built student accommodation near universities',
    isActive: true,
    order: 8
  },
  {
    name: 'Senior Living',
    icon: '🏘️',
    minInvestment: 200000,
    maxInvestment: 1500000,
    returnRate: 0.10,
    duration: 600,
    description: 'Retirement communities and assisted living facilities',
    isActive: true,
    order: 9
  },
  {
    name: 'Mixed-Use Development',
    icon: '🏗️',
    minInvestment: 250000,
    maxInvestment: 2000000,
    returnRate: 0.15,
    duration: 730,
    description: 'Large-scale mixed-use developments combining residential and commercial',
    isActive: true,
    order: 10
  },
  {
    name: 'Agricultural Land',
    icon: '🌾',
    minInvestment: 10000,
    maxInvestment: 100000,
    returnRate: 0.07,
    duration: 365,
    description: 'Farmland and agricultural properties with development potential',
    isActive: true,
    order: 11
  },
  {
    name: 'Historic Properties',
    icon: '🏛️',
    minInvestment: 150000,
    maxInvestment: 800000,
    returnRate: 0.12,
    duration: 540,
    description: 'Restored historic buildings with preservation tax benefits',
    isActive: true,
    order: 12
  },
  {
    name: 'Modern Downtown Lofts',
    icon: '🏙️',
    minInvestment: 200000,
    maxInvestment: 1200000,
    returnRate: 0.16,
    duration: 480,
    description: 'Contemporary loft apartments in prime downtown locations',
    isActive: true,
    order: 13
  },
  {
    name: 'Beachfront Villas',
    icon: '🏖️',
    minInvestment: 500000,
    maxInvestment: 3000000,
    returnRate: 0.18,
    duration: 600,
    description: 'Luxury beachfront villas with ocean views and premium amenities',
    isActive: true,
    order: 14
  },
  {
    name: 'Eco-Friendly Apartments',
    icon: '🌱',
    minInvestment: 150000,
    maxInvestment: 800000,
    returnRate: 0.14,
    duration: 420,
    description: 'Sustainable green apartments with solar panels and energy efficiency',
    isActive: true,
    order: 15
  },
  {
    name: 'Penthouse Suites',
    icon: '🏰',
    minInvestment: 750000,
    maxInvestment: 5000000,
    returnRate: 0.20,
    duration: 720,
    description: 'Exclusive penthouse suites with panoramic city views and luxury finishes',
    isActive: true,
    order: 16
  },
  {
    name: 'Suburban Townhouses',
    icon: '🏘️',
    minInvestment: 180000,
    maxInvestment: 900000,
    returnRate: 0.13,
    duration: 360,
    description: 'Modern townhouse communities in family-friendly suburban areas',
    isActive: true,
    order: 17
  }
];

async function seedRealEstatePlans() {
  try {
    // Connect to database
    await mongoose.connect(process.env.MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log('Connected to MongoDB');

    // Check if plans already exist
    const existingPlans = await RealEstatePlan.countDocuments();
    if (existingPlans > 0) {
      console.log(`Found ${existingPlans} existing real estate plans. Skipping seed.`);
      return;
    }

    // Insert default plans
    await RealEstatePlan.insertMany(defaultRealEstatePlans);
    console.log(`✅ Created ${defaultRealEstatePlans.length} default real estate plans`);

  } catch (error) {
    console.error('Error seeding real estate plans:', error);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
  }
}

// Run the seed function
if (require.main === module) {
  seedRealEstatePlans();
}

module.exports = { seedRealEstatePlans, defaultRealEstatePlans };
