const pool = require('../db');
const logger = require('../utils/logger');

class OrderService {
  /**
   * Create a new order with transaction
   * Atomically: check inventory, reserve stock, create order, items, and payment
   */
  async createOrder(userId, items) {
    const client = await pool.connect();
    const transactionId = `order-${Date.now()}`;

    try {
      logger.info('TRANSACTION_START', { transactionId, userId });
      
      // Start transaction
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');

      // Validate user exists
      const userResult = await client.query('SELECT id FROM users WHERE id = $1', [userId]);
      if (userResult.rows.length === 0) {
        throw new Error('User not found');
      }

      // Validate and reserve inventory
      let totalAmount = 0;
      const itemDetails = [];

      for (const item of items) {
        logger.info('INVENTORY_CHECK_START', { transactionId, productId: item.productId });

        // Get current stock with locking
        const productResult = await client.query(
          'SELECT id, price, stock, version FROM products WHERE id = $1 FOR UPDATE',
          [item.productId]
        );

        if (productResult.rows.length === 0) {
          throw new Error(`Product ${item.productId} not found`);
        }

        const product = productResult.rows[0];
        const currentStock = product.stock;
        const requestedQuantity = item.quantity;

        // Check if sufficient stock exists
        if (currentStock < requestedQuantity) {
          throw new Error(
            `Insufficient stock for product ${item.productId}. ` +
            `Requested: ${requestedQuantity}, Available: ${currentStock}`
          );
        }

        logger.info('INVENTORY_CHECK_SUCCESS', { transactionId, productId: item.productId });

        // Calculate item total
        const itemTotal = parseFloat(product.price) * requestedQuantity;
        totalAmount += itemTotal;

        itemDetails.push({
          productId: item.productId,
          quantity: requestedQuantity,
          price: parseFloat(product.price),
          itemTotal
        });

        // Reserve inventory (decrease stock)
        const newStock = currentStock - requestedQuantity;
        const updateResult = await client.query(
          'UPDATE products SET stock = $1, version = version + 1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND version = $3',
          [newStock, item.productId, product.version]
        );

        if (updateResult.rowCount === 0) {
          throw new Error(`Optimistic lock conflict on product ${item.productId}`);
        }

        logger.info('STOCK_RESERVED', { transactionId, productId: item.productId, newStock });
      }

      // Create order
      logger.info('CREATE_ORDER_START', { transactionId, userId, totalAmount });
      
      const orderResult = await client.query(
        'INSERT INTO orders (user_id, status, total_amount, created_at) VALUES ($1, $2, $3, CURRENT_TIMESTAMP) RETURNING id, status, created_at',
        [userId, 'processing', totalAmount]
      );

      const orderId = orderResult.rows[0].id;
      logger.info('ORDER_CREATED', { transactionId, orderId, status: 'processing' });

      // Create order items
      for (const itemDetail of itemDetails) {
        await client.query(
          'INSERT INTO order_items (order_id, product_id, quantity, price, created_at) VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)',
          [orderId, itemDetail.productId, itemDetail.quantity, itemDetail.price]
        );
      }

      logger.info('ORDER_ITEMS_CREATED', { transactionId, orderId, itemCount: itemDetails.length });

      // Process payment (simulated - always succeeds for this implementation)
      logger.info('PAYMENT_PROCESSING_START', { transactionId, orderId, amount: totalAmount });

      const paymentResult = await client.query(
        'INSERT INTO payments (order_id, amount, status, created_at) VALUES ($1, $2, $3, CURRENT_TIMESTAMP) RETURNING id, status',
        [orderId, totalAmount, 'succeeded']
      );

      logger.info('PAYMENT_SUCCEEDED', { transactionId, orderId, amount: totalAmount });

      // Commit transaction
      await client.query('COMMIT');
      logger.info('TRANSACTION_COMMIT', { transactionId, orderId });

      return {
        orderId,
        status: 'processing',
        totalAmount
      };
    } catch (error) {
      // Rollback on any error
      try {
        await client.query('ROLLBACK');
        logger.info('TRANSACTION_ROLLBACK', { transactionId, error: error.message });
      } catch (rollbackError) {
        logger.error('ROLLBACK_FAILED', { transactionId, error: rollbackError.message });
      }
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Get order details with user and items
   */
  async getOrderDetails(orderId) {
    try {
      // Get order with user details
      const orderResult = await pool.query(
        `SELECT o.id, o.status, o.total_amount, o.created_at, u.id as user_id, u.email
         FROM orders o
         JOIN users u ON o.user_id = u.id
         WHERE o.id = $1`,
        [orderId]
      );

      if (orderResult.rows.length === 0) {
        throw new Error('Order not found');
      }

      const order = orderResult.rows[0];

      // Get order items
      const itemsResult = await pool.query(
        `SELECT oi.product_id, p.name as product_name, oi.quantity, oi.price
         FROM order_items oi
         JOIN products p ON oi.product_id = p.id
         WHERE oi.order_id = $1`,
        [orderId]
      );

      return {
        orderId: order.id,
        status: order.status,
        totalAmount: parseFloat(order.total_amount),
        createdAt: order.created_at.toISOString(),
        user: {
          id: order.user_id,
          email: order.email
        },
        items: itemsResult.rows.map(item => ({
          productId: item.product_id,
          productName: item.product_name,
          quantity: item.quantity,
          price: parseFloat(item.price)
        }))
      };
    } catch (error) {
      logger.error('Error fetching order details', { error: error.message, orderId });
      throw error;
    }
  }

  /**
   * Cancel an order - idempotent operation
   * Atomically: restore stock, update order status
   */
  async cancelOrder(orderId) {
    const client = await pool.connect();
    const transactionId = `cancel-${orderId}-${Date.now()}`;

    try {
      logger.info('CANCEL_ORDER_START', { transactionId, orderId });
      
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');

      // Get order with lock
      const orderResult = await client.query(
        'SELECT id, status FROM orders WHERE id = $1 FOR UPDATE',
        [orderId]
      );

      if (orderResult.rows.length === 0) {
        throw new Error('Order not found');
      }

      const order = orderResult.rows[0];
      const currentStatus = order.status;

      // Check if order is in a cancelable state
      if (currentStatus === 'cancelled') {
        // Idempotent: already cancelled, return success without changes
        logger.info('ORDER_ALREADY_CANCELLED', { transactionId, orderId });
        await client.query('COMMIT');
        return { orderId, status: 'cancelled' };
      }

      if (['shipped', 'delivered'].includes(currentStatus)) {
        throw new Error(`Cannot cancel order with status: ${currentStatus}`);
      }

      // Get order items to restore stock
      const itemsResult = await client.query(
        'SELECT product_id, quantity FROM order_items WHERE order_id = $1',
        [orderId]
      );

      // Restore stock for each item
      for (const item of itemsResult.rows) {
        logger.info('STOCK_RESTORE_START', { transactionId, productId: item.product_id });

        const productResult = await client.query(
          'SELECT stock FROM products WHERE id = $1 FOR UPDATE',
          [item.product_id]
        );

        if (productResult.rows.length > 0) {
          const newStock = productResult.rows[0].stock + item.quantity;
          await client.query(
            'UPDATE products SET stock = $1, version = version + 1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
            [newStock, item.product_id]
          );

          logger.info('STOCK_RESTORED', { transactionId, productId: item.product_id, restoredQuantity: item.quantity });
        }
      }

      // Update order status to cancelled
      await client.query(
        'UPDATE orders SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
        ['cancelled', orderId]
      );

      await client.query('COMMIT');
      logger.info('TRANSACTION_COMMIT', { transactionId, orderId, status: 'cancelled' });

      return { orderId, status: 'cancelled' };
    } catch (error) {
      try {
        await client.query('ROLLBACK');
        logger.info('TRANSACTION_ROLLBACK', { transactionId, error: error.message });
      } catch (rollbackError) {
        logger.error('ROLLBACK_FAILED', { transactionId, error: rollbackError.message });
      }
      throw error;
    } finally {
      client.release();
    }
  }
}

module.exports = new OrderService();
