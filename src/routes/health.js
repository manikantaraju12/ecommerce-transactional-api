const express = require('express');
const pool = require('../db');
const logger = require('../utils/logger');

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    // Test database connection
    const result = await pool.query('SELECT 1');
    
    logger.info('Health check passed', { db: 'healthy' });
    res.status(200).json({ status: 'ok', db: 'healthy' });
  } catch (error) {
    logger.error('Health check failed', { error: error.message, db: 'unhealthy' });
    res.status(503).json({ status: 'error', db: 'unhealthy' });
  }
});

module.exports = router;
