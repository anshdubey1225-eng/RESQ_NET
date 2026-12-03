require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');

const connectDB = require('./config/db');
const { seedIfEmpty } = require('./seed/seedData');

const authRoutes = require('./routes/authRoutes');
const incidentRoutes = require('./routes/incidentRoutes');
const teamRoutes = require('./routes/teamRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const notificationRoutes = require('./routes/notificationRoutes');

const app = express();
const PORT = process.env.PORT || 5000;
const FRONTEND_DIR = process.env.FRONTEND_DIR || path.join(__dirname, '..', 'electro empire');

// Middleware
app.use(cors());
app.use(express.json());

// Health check
app.get('/api/health', function (req, res) {
  res.json({ ok: true, service: 'RESQNET API', status: 'running' });
});

// REST API Routes
app.use('/api', authRoutes);
app.use('/api/incidents', incidentRoutes);
app.use('/api/teams', teamRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api', notificationRoutes);

// Serve existing RESQNET HTML/CSS/JS frontend
app.use(express.static(FRONTEND_DIR));

// Start server after connecting to MongoDB Atlas
connectDB()
  .then(function () {
    return seedIfEmpty();
  })
  .then(function () {
    app.listen(PORT, function () {
      console.log('RESQNET server running at http://localhost:' + PORT);
      console.log('Serving frontend from: ' + FRONTEND_DIR);
    });
  })
  .catch(function (err) {
    console.error('Startup failed:', err.message);
    process.exit(1);
  });
