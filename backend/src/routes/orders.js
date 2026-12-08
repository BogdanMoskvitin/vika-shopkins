const express = require('express');
const { getDatabase, saveDatabase } = require('../config/database');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

function getRows(sql, params = []) {
  const db = getDatabase();
  const statement = db.prepare(sql);

  try {
    statement.bind(params);

    const rows = [];

    while (statement.step()) {
      rows.push(statement.getAsObject());
    }

    return rows;
  } finally {
    statement.free();
  }
}

function getOrderById(orderId, userId) {
  const orders = getRows(`
    SELECT
      id,
      total,
      recipient_name,
      phone,
      address,
      comment,
      status,
      created_at
    FROM orders
    WHERE id = ? AND user_id = ?
  `, [orderId, userId]);

  if (orders.length === 0) {
    return null;
  }

  const order = orders[0];

  order.items = getRows(`
    SELECT
      order_items.product_id,
      products.name,
      order_items.quantity,
      order_items.price,
      order_items.quantity * order_items.price AS subtotal
    FROM order_items
    INNER JOIN products ON products.id = order_items.product_id
    WHERE order_items.order_id = ?
  `, [orderId]);

  return order;
}

// Создание заказа
router.post('/', authMiddleware, (req, res) => {
  const {
    recipientName,
    phone,
    address,
    comment,
    items
  } = req.body;

  const normalizedRecipientName = String(recipientName || '').trim();
  const normalizedPhone = String(phone || '').trim();
  const normalizedAddress = String(address || '').trim();
  const normalizedComment = String(comment || '').trim();

  if (
    normalizedRecipientName.length < 2 ||
    normalizedRecipientName.length > 100
  ) {
    return res.status(400).json({
      message: 'Укажите имя получателя от 2 до 100 символов'
    });
  }

  if (normalizedPhone.length < 5 || normalizedPhone.length > 30) {
    return res.status(400).json({
      message: 'Укажите корректный номер телефона'
    });
  }

  if (normalizedAddress.length < 5 || normalizedAddress.length > 300) {
    return res.status(400).json({
      message: 'Адрес должен содержать от 5 до 300 символов'
    });
  }

  if (normalizedComment.length > 500) {
    return res.status(400).json({
      message: 'Комментарий не должен превышать 500 символов'
    });
  }

  if (!Array.isArray(items) || items.length === 0 || items.length > 50) {
    return res.status(400).json({
      message: 'Корзина пуста или содержит слишком много товаров'
    });
  }

  const normalizedItems = [];

  for (const item of items) {
    const productId = Number(item.productId);
    const quantity = Number(item.quantity);

    if (
      !Number.isInteger(productId) ||
      productId <= 0 ||
      !Number.isInteger(quantity) ||
      quantity <= 0 ||
      quantity > 99
    ) {
      return res.status(400).json({
        message: 'Некорректные данные товаров в заказе'
      });
    }

    if (normalizedItems.some(existing => existing.productId === productId)) {
      return res.status(400).json({
        message: 'В заказе обнаружены повторяющиеся товары'
      });
    }

    normalizedItems.push({ productId, quantity });
  }

  const db = getDatabase();

  try {
    db.run('BEGIN TRANSACTION');

    let total = 0;
    const orderItems = [];

    // Проверяем товары и рассчитываем сумму на сервере
    for (const item of normalizedItems) {
      const products = getRows(`
        SELECT id, name, price, stock
        FROM products
        WHERE id = ?
      `, [item.productId]);

      if (products.length === 0) {
        const error = new Error(`Товар с ID ${item.productId} не найден`);
        error.statusCode = 404;
        throw error;
      }

      const product = products[0];

      if (product.stock < item.quantity) {
        const error = new Error(
          `Недостаточно товара «${product.name}» на складе`
        );
        error.statusCode = 409;
        throw error;
      }

      total += product.price * item.quantity;

      orderItems.push({
        productId: product.id,
        quantity: item.quantity,
        price: product.price
      });
    }

    total = Math.round(total * 100) / 100;

    const createdAt = new Date().toISOString();

    db.run(`
      INSERT INTO orders (
        user_id,
        total,
        recipient_name,
        phone,
        address,
        comment,
        created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [
      req.userId,
      total,
      normalizedRecipientName,
      normalizedPhone,
      normalizedAddress,
      normalizedComment || null,
      createdAt
    ]);

    const orderIdResult = db.exec('SELECT last_insert_rowid() AS id');
    const orderId = orderIdResult[0].values[0][0];

    // Сохраняем товары заказа и уменьшаем остатки
    for (const item of orderItems) {
      db.run(`
        INSERT INTO order_items (
          order_id,
          product_id,
          quantity,
          price
        )
        VALUES (?, ?, ?, ?)
      `, [
        orderId,
        item.productId,
        item.quantity,
        item.price
      ]);

      db.run(`
        UPDATE products
        SET stock = stock - ?
        WHERE id = ?
      `, [
        item.quantity,
        item.productId
      ]);
    }

    db.run('COMMIT');
    saveDatabase();

    const order = getOrderById(orderId, req.userId);

    return res.status(201).json({
      message: 'Заказ успешно оформлен',
      order
    });
  } catch (error) {
    try {
      db.run('ROLLBACK');
    } catch {
      // Транзакция могла быть уже завершена
    }

    console.error('Ошибка создания заказа:', error);

    return res.status(error.statusCode || 500).json({
      message: error.statusCode
        ? error.message
        : 'Не удалось оформить заказ'
    });
  }
});

// Получение истории заказов текущего пользователя
router.get('/', authMiddleware, (req, res) => {
  const orders = getRows(`
    SELECT
      id,
      total,
      recipient_name,
      phone,
      address,
      comment,
      status,
      created_at
    FROM orders
    WHERE user_id = ?
    ORDER BY id DESC
  `, [req.userId]);

  return res.json({ orders });
});

// Получение одного заказа текущего пользователя
router.get('/:id', authMiddleware, (req, res) => {
  const orderId = Number(req.params.id);

  if (!Number.isInteger(orderId) || orderId <= 0) {
    return res.status(400).json({
      message: 'Некорректный номер заказа'
    });
  }

  const order = getOrderById(orderId, req.userId);

  if (!order) {
    return res.status(404).json({
      message: 'Заказ не найден'
    });
  }

  return res.json({ order });
});

module.exports = router;
