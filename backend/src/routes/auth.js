const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getDatabase, saveDatabase } = require('../config/database');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || 'vika-shop-local-development-secret';

function findUserByEmail(email) {
  const db = getDatabase();

  const statement = db.prepare(`
    SELECT id, name, email, password_hash, phone
    FROM users
    WHERE email = ?
  `);

  statement.bind([email]);

  const user = statement.step()
    ? statement.getAsObject()
    : null;

  statement.free();

  return user;
}

function createToken(userId) {
  return jwt.sign(
    { userId },
    JWT_SECRET,
    { expiresIn: '1d' }
  );
}

// Регистрация
router.post('/register', (req, res) => {
  const { name, email, password, phone } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({
      message: 'Заполните обязательные поля'
    });
  }

  const normalizedName = String(name).trim();
  const normalizedEmail = String(email).trim().toLowerCase();
  const normalizedPassword = String(password);

  if (normalizedName.length < 2 || normalizedName.length > 100) {
    return res.status(400).json({
      message: 'Имя должно содержать от 2 до 100 символов'
    });
  }

  if (normalizedEmail.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return res.status(400).json({
      message: 'Некорректный email'
    });
  }

  if (normalizedPassword.length < 8) {
    return res.status(400).json({
      message: 'Пароль должен содержать минимум 8 символов'
    });
  }

  if (findUserByEmail(normalizedEmail)) {
    return res.status(409).json({
      message: 'Пользователь с таким email уже существует'
    });
  }

  const passwordHash = bcrypt.hashSync(normalizedPassword, 10);
  const db = getDatabase();

  db.run(`
    INSERT INTO users (name, email, password_hash, phone)
    VALUES (?, ?, ?, ?)
  `, [
    normalizedName,
    normalizedEmail,
    passwordHash,
    phone ? String(phone).trim() : null
  ]);

  saveDatabase();

  const result = db.exec('SELECT last_insert_rowid() AS id');
  const userId = result[0].values[0][0];

  const user = {
    id: userId,
    name: normalizedName,
    email: normalizedEmail,
    phone: phone ? String(phone).trim() : null
  };

  return res.status(201).json({
    message: 'Регистрация прошла успешно',
    token: createToken(userId),
    user
  });
});

// Авторизация
router.post('/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      message: 'Введите email и пароль'
    });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = findUserByEmail(normalizedEmail);

  if (!user || !bcrypt.compareSync(String(password), user.password_hash)) {
    return res.status(401).json({
      message: 'Неверный email или пароль'
    });
  }

  const safeUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone
  };

  return res.json({
    message: 'Авторизация прошла успешно',
    token: createToken(user.id),
    user: safeUser
  });
});

// Получение текущего пользователя
router.get('/me', authMiddleware, (req, res) => {
  const db = getDatabase();

  const statement = db.prepare(`
    SELECT id, name, email, phone
    FROM users
    WHERE id = ?
  `);

  statement.bind([req.userId]);

  const user = statement.step()
    ? statement.getAsObject()
    : null;

  statement.free();

  if (!user) {
    return res.status(404).json({
      message: 'Пользователь не найден'
    });
  }

  return res.json({ user });
});

// Редактирование данных текущего пользователя
router.put('/me', authMiddleware, (req, res) => {
  const { name, phone } = req.body;

  if (name === undefined) {
    return res.status(400).json({
      message: 'Укажите имя'
    });
  }

  const normalizedName = String(name).trim();

  if (normalizedName.length < 2 || normalizedName.length > 100) {
    return res.status(400).json({
      message: 'Имя должно содержать от 2 до 100 символов'
    });
  }

  const normalizedPhone = phone
    ? String(phone).trim()
    : null;

  const db = getDatabase();

  db.run(`
    UPDATE users
    SET name = ?, phone = ?
    WHERE id = ?
  `, [
    normalizedName,
    normalizedPhone,
    req.userId
  ]);

  saveDatabase();

  const statement = db.prepare(`
    SELECT id, name, email, phone
    FROM users
    WHERE id = ?
  `);

  statement.bind([req.userId]);

  const user = statement.step()
    ? statement.getAsObject()
    : null;

  statement.free();

  if (!user) {
    return res.status(404).json({
      message: 'Пользователь не найден'
    });
  }

  return res.json({
    message: 'Данные успешно обновлены',
    user
  });
});

// Смена пароля текущего пользователя
router.put('/change-password', authMiddleware, (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({
      message: 'Заполните все поля'
    });
  }

  const normalizedCurrentPassword = String(currentPassword);
  const normalizedNewPassword = String(newPassword);

  if (normalizedNewPassword.length < 8) {
    return res.status(400).json({
      message: 'Новый пароль должен содержать минимум 8 символов'
    });
  }

  if (normalizedCurrentPassword === normalizedNewPassword) {
    return res.status(400).json({
      message: 'Новый пароль должен отличаться от текущего'
    });
  }

  const db = getDatabase();

  const statement = db.prepare(`
    SELECT password_hash
    FROM users
    WHERE id = ?
  `);

  statement.bind([req.userId]);

  const user = statement.step()
    ? statement.getAsObject()
    : null;

  statement.free();

  if (!user) {
    return res.status(404).json({
      message: 'Пользователь не найден'
    });
  }

  if (!bcrypt.compareSync(normalizedCurrentPassword, user.password_hash)) {
    return res.status(400).json({
      message: 'Текущий пароль указан неверно'
    });
  }

  const newPasswordHash = bcrypt.hashSync(normalizedNewPassword, 10);

  db.run(`
    UPDATE users
    SET password_hash = ?
    WHERE id = ?
  `, [
    newPasswordHash,
    req.userId
  ]);

  saveDatabase();

  return res.json({
    message: 'Пароль успешно изменён'
  });
});

module.exports = router;
