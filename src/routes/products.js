const express = require('express');
const pool = require('../db');
const logger = require('../utils/logger');

const router = express.Router();

// GET /api/products - List all products
router.get('/', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, name, price, stock FROM products ORDER BY id ASC'
    );
    
    const products = result.rows.map(row => ({
      id: row.id,
      name: row.name,
      price: parseFloat(row.price),
      stock: row.stock
    }));

    logger.info('Products fetched', { count: products.length });
    res.status(200).json(products);
  } catch (error) {
    logger.error('Error fetching products', { error: error.message });
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

module.exports = router;
