const dotenv = require('dotenv');
const connectDB = require('./config/database');

dotenv.config();

const test = async () => {
  try {
    const conn = await connectDB();
    console.log('Test successful');
    await conn.connection.close();
    process.exit(0);
  } catch (err) {
    console.error('Test failed:', err);
    process.exit(1);
  }
};

test();
