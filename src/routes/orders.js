const express = require('express');
const orderService = require('../services/orderService');
const logger = require('../utils/logger');

const router = express.Router();

// POST /api/orders - Create a new order (with transaction)
router.post('/', async (req, res) => {
  const { userId, items } = req.body;

  try {
    // Validate request
    if (!userId || !items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        error: 'Invalid request. Required: userId and items array with productId and quantity'
      });
    }

    // Validate items
    for (const item of items) {
      if (!item.productId || !item.quantity || item.quantity <= 0) {
        return res.status(400).json({
          error: 'Invalid item. Each item must have productId and quantity > 0'
        });
      }
    }

    logger.info('Create order request', { userId, itemCount: items.length });
    const order = await orderService.createOrder(userId, items);
    
    res.status(201).json({
      orderId: order.orderId,
      status: order.status,
      totalAmount: order.totalAmount
    });
  } catch (error) {
    logger.error('Error creating order', { error: error.message });
    
    if (error.message.includes('Insufficient stock')) {
      return res.status(400).json({ error: error.message });
    }
    if (error.message.includes('not found')) {
      return res.status(404).json({ error: error.message });
    }
    if (error.message.includes('Optimistic lock')) {
      return res.status(409).json({ error: 'Concurrent modification detected. Please retry.' });
    }
    
    res.status(500).json({ error: 'Failed to create order' });
  }
});

// GET /api/orders/:orderId - Get order details
router.get('/:orderId', async (req, res) => {
  const { orderId } = req.params;

  try {
    if (!orderId) {
      return res.status(400).json({ error: 'Order ID is required' });
    }

    logger.info('Get order details request', { orderId });
    const order = await orderService.getOrderDetails(parseInt(orderId));
    
    res.status(200).json(order);
  } catch (error) {
    logger.error('Error fetching order', { error: error.message });
    
    if (error.message.includes('not found')) {
      return res.status(404).json({ error: 'Order not found' });
    }
    
    res.status(500).json({ error: 'Failed to fetch order' });
  }
});

// PUT /api/orders/:orderId/cancel - Cancel an order (idempotent, transactional)
router.put('/:orderId/cancel', async (req, res) => {
  const { orderId } = req.params;

  try {
    if (!orderId) {
      return res.status(400).json({ error: 'Order ID is required' });
    }

    logger.info('Cancel order request', { orderId });
    const result = await orderService.cancelOrder(parseInt(orderId));
    
    res.status(200).json(result);
  } catch (error) {
    logger.error('Error cancelling order', { error: error.message });
    
    if (error.message.includes('not found')) {
      return res.status(404).json({ error: 'Order not found' });
    }
    if (error.message.includes('Cannot cancel')) {
      return res.status(400).json({ error: error.message });
    }
    
    res.status(500).json({ error: 'Failed to cancel order' });
  }
});

module.exports = router;
