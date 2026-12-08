const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const databasePath = path.join(__dirname, '../../database/shop.sqlite');

let db;

async function initializeDatabase() {
  const SQL = await initSqlJs();

  if (fs.existsSync(databasePath)) {
    const fileBuffer = fs.readFileSync(databasePath);
    db = new SQL.Database(fileBuffer);
    console.log('Существующая база данных загружена.');
  } else {
    db = new SQL.Database();
    console.log('Создана новая база данных.');
  }

  db.run('PRAGMA foreign_keys = ON');

  createTables();

  if (!fs.existsSync(databasePath)) {
    seedDatabase();
  }

  saveDatabase();

  return db;
}

function createTables() {
  db.run(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      price REAL NOT NULL,
      stock INTEGER NOT NULL,
      category TEXT NOT NULL,
      image TEXT
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      phone TEXT
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      total REAL NOT NULL,
      recipient_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      address TEXT NOT NULL,
      comment TEXT,
      status TEXT NOT NULL DEFAULT 'Новый',
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      price REAL NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id),
      FOREIGN KEY (product_id) REFERENCES products(id)
    )
  `);
}

function seedDatabase() {
  const products = [
    ['Настольная лампа', 'Компактная лампа для рабочего стола.', 2490, 15, 'Гостиная', '/images/products/lamp.jpg'],
    ['Плед мягкий', 'Тёплый декоративный плед.', 1890, 20, 'Спальня', '/images/products/blanket.jpg'],
    ['Набор полотенец', 'Набор из трёх хлопковых полотенец.', 1290, 25, 'Ванная', '/images/products/towels.jpg'],
    ['Кружка керамическая', 'Керамическая кружка объёмом 350 мл.', 490, 30, 'Кухня', '/images/products/mug.jpg'],
    ['Ваза стеклянная', 'Минималистичная стеклянная ваза.', 1590, 8, 'Гостиная', '/images/products/vase.jpg'],
    ['Подушка декоративная', 'Мягкая подушка для дивана.', 990, 12, 'Гостиная', '/images/products/pillow.jpg'],
    ['Органайзер для кухни', 'Удобный органайзер для хранения.', 790, 18, 'Кухня', '/images/products/organizer.jpg'],
    ['Дозатор для мыла', 'Настольный дозатор для жидкого мыла.', 650, 14, 'Ванная', '/images/products/soap.jpg'],
    ['Постельное бельё', 'Комплект хлопкового постельного белья.', 3990, 5, 'Спальня', '/images/products/bedding.jpg'],
    ['Чайник заварочный', 'Стеклянный чайник для заваривания чая.', 1790, 10, 'Кухня', '/images/products/teapot.jpg'],
    ['Корзина для белья', 'Вместительная корзина для белья.', 2190, 7, 'Ванная', '/images/products/basket.jpg'],
    ['Часы настенные', 'Настенные часы лаконичного дизайна.', 2990, 0, 'Гостиная', '/images/products/clock.jpg'],
    ['Скатерть', 'Декоративная скатерть для обеденного стола.', 1190, 16, 'Кухня', '/images/products/tablecloth.jpg'],
    ['Коврик для ванной', 'Мягкий нескользящий коврик.', 890, 11, 'Ванная', '/images/products/mat.jpg'],
    ['Ночник', 'Небольшой ночник с мягким светом.', 1390, 9, 'Спальня', '/images/products/nightlight.jpg'],
    ['Полка настенная', 'Настенная полка для декора и хранения.', 2590, 6, 'Гостиная', '/images/products/shelf.jpg']
  ];

  const insertProduct = db.prepare(`
    INSERT INTO products (name, description, price, stock, category, image)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  for (const product of products) {
    insertProduct.run(product);
  }

  insertProduct.free();

  const bcrypt = require('bcryptjs');

  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, phone)
    VALUES (?, ?, ?, ?)
  `);

  insertUser.run([
    'Анна',
    'anna@example.com',
    bcrypt.hashSync('Test123456', 10),
    '+79990000001'
  ]);

  insertUser.run([
    'Иван',
    'ivan@example.com',
    bcrypt.hashSync('Test123456', 10),
    '+79990000002'
  ]);

  insertUser.free();

  console.log('Добавлены тестовые товары и пользователи.');
}

function saveDatabase() {
  const data = db.export();

  fs.mkdirSync(path.dirname(databasePath), { recursive: true });
  fs.writeFileSync(databasePath, Buffer.from(data));
}

function getDatabase() {
  if (!db) {
    throw new Error('База данных ещё не инициализирована.');
  }

  return db;
}

module.exports = {
  initializeDatabase,
  getDatabase,
  saveDatabase
};
