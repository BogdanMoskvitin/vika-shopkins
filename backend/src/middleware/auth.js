const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'vika-shop-local-development-secret';

function authMiddleware(req, res, next) {
  const authorization = req.headers.authorization;

  if (!authorization || !authorization.startsWith('Bearer ')) {
    return res.status(401).json({
      message: 'Необходима авторизация'
    });
  }

  const token = authorization.slice(7);

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.userId = payload.userId;
    next();
  } catch {
    return res.status(401).json({
      message: 'Недействительный или просроченный токен'
    });
  }
}

module.exports = authMiddleware;
