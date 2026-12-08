const express = require('express');
const { getDatabase } = require('../config/database');

const router = express.Router();

// Получение списка товаров
router.get('/', (req, res) => {
  try {
    const db = getDatabase();

    const {
      search,
      category,
      sort
    } = req.query;

    let sql = 'SELECT * FROM products WHERE 1 = 1';
    const params = [];

    // Поиск по названию
    if (search) {
      sql += ' AND name LIKE ?';
      params.push(`%${search}%`);
    }

    // Фильтрация по категории
    if (category) {
      sql += ' AND category = ?';
      params.push(category);
    }

    // Сортировка
    if (sort === 'price_asc') {
      sql += ' ORDER BY price ASC';
    } else if (sort === 'price_desc') {
      sql += ' ORDER BY price DESC';
    } else {
      sql += ' ORDER BY id ASC';
    }

    const statement = db.prepare(sql);
    
    try {
      statement.bind(params);

      const products = [];

      while (statement.step()) {
        products.push(statement.getAsObject());
      }

      res.json(products);
    } finally {
      statement.free();
    }
  } catch (error) {
    console.error('Ошибка получения товаров:', error);
    res.status(500).json({
      message: 'Не удалось получить товары'
    });
  }
});

// Получение одного товара
router.get('/:id', (req, res) => {
  try {
    const db = getDatabase();
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        message: 'Некорректный ID товара'
      });
    }

    const statement = db.prepare(
      'SELECT * FROM products WHERE id = ?'
    );

    try {
      statement.bind([id]);

      if (!statement.step()) {
        return res.status(404).json({
          message: 'Товар не найден'
        });
      }

      const product = statement.getAsObject();

      res.json(product);
    } finally {
      statement.free();
    }
  } catch (error) {
    console.error('Ошибка получения товара:', error);
    res.status(500).json({
      message: 'Не удалось получить товар'
    });
  }
});

module.exports = router;
