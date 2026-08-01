const express = require('express');
const cors = require('cors');
const fileUpload = require('express-fileupload');

require('./config/loadEnv');

const connectDB = require('./config/database');
const { corsOriginCallback } = require('./config/cors');
const { getPort } = require('./config/env');

connectDB();

const app = express();

app.use(
  cors({
    credentials: true,
    origin: corsOriginCallback,
  }),
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(fileUpload());

app.use('/uploads', (req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Range');
  res.header('Accept-Ranges', 'bytes');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
}, express.static('uploads'));

const authRoutes = require('./routes/auth');
const filmRoutes = require('./routes/films');
const feesRoutes = require('./routes/fees');
const awardCategoriesRoutes = require('./routes/awardCategories');
const teamRoutes = require('./routes/team');
const contactRoutes = require('./routes/contact');
const adminRoutes = require('./routes/admin');
const notificationRoutes = require('./routes/notifications');
const paymentRoutes = require('./routes/payments');

app.use('/api/auth', authRoutes);
app.use('/api/films', filmRoutes);
app.use('/api/fees', feesRoutes);
app.use('/api/award-categories', awardCategoriesRoutes);
app.use('/api/team', teamRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/payments', paymentRoutes);

app.use('/api/admin', adminRoutes);

app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'Server is running' });
});

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
  });
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    success: false,
    message: 'Internal server error',
  });
});

const PORT = getPort();
if (PORT == null) {
  console.error('Invalid or missing PORT in .env. Set PORT= (see .env.example), then npm start.');
  process.exit(1);
}

const server = app.listen(PORT, () => {
  console.log(`Listening on ${PORT}`);
});

server.on('error', (err) => {
  console.error(err.code === 'EADDRINUSE' ? `Port ${PORT} already in use. Change PORT in .env.` : err);
  process.exit(1);
});

process.on('unhandledRejection', (err, promise) => {
  console.log(`Error: ${err.message}`);
  server.close(() => process.exit(1));
});
