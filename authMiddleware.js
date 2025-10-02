const jwt = require('jsonwebtoken');
const JWT_SECRET = 'este-es-un-secreto-mucho-mas-largo-y-seguro-para-proyecto-maiz';

function authMiddleware(req, res, next) {
  // 1. Obtener el token del encabezado de la petición
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Formato "Bearer TOKEN"

  // 2. Si no hay token, denegar el acceso
    if (token == null) {
    return res.sendStatus(401); // 401 = No autorizado
    }

  // 3. Verificar que el token sea válido
    jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.sendStatus(403); // 403 = Prohibido (el token no es válido)
    }
    req.user = user;
    next(); // Si todo está bien, continuar a la ruta solicitada
    });
}

module.exports = authMiddleware;