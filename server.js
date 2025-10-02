// 1. Importar la librerías
const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const authMiddleware = require('./authMiddleware');
const multer = require('multer'); // <--- AÑADIR
const path = require('path');   // <--- AÑADIR

// --- CONFIGURACIÓN DE MULTER PARA SUBIDA DE ARCHIVOS ---
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        // Guardaremos los archivos en la carpeta 'uploads' DENTRO de la carpeta raíz (fuera de 'backend')
        cb(null, '../uploads/');
    },
    filename: function (req, file, cb) {
        // Creamos un nombre de archivo único para evitar colisiones
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });

// Configuración de la conexión a la base de datos
const pool = new Pool({
  user: 'postgres', 
  host: 'localhost',
  database: 'proyectomaiz_db', 
  password: 'luisfer132826', 
  port: 1326, 
});

// 2. Crear una aplicación de Express
const app = express();
app.use(cors());
// Middleware para que Express entienda JSON
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));
app.use((req, res, next) => {
  console.log(`Petición recibida: ${req.method} ${req.originalUrl}`);
  next(); // Pasa la petición al siguiente middleware o ruta
});


// 3. Definir un "puerto" para que el servidor escuche
// Piensa en un puerto como una puerta específica en tu computadora.
// El 3000 es un puerto comúnmente usado para desarrollo.
const PORT = process.env.PORT || 3000;


app.get('/', (req, res) => {
  res.send('¡Hola, Mundo! Este es el backend de ProyectoMaiz. 🌽');
});

// GET /api/productos - Devuelve todos los productos desde la BASE DE DATOS
app.get('/api/productos', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM productos');
    res.json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Error en el servidor');
  }
});
// POST /api/mensajes - Recibe un nuevo mensaje y lo guarda en la BD
app.post('/api/mensajes', async (req, res) => {
  // 1. Extraemos los datos que el frontend nos envía en el 'body'
  const { nombre, email, mensaje } = req.body;

  // 2. Una validación simple para asegurarnos de que no vengan vacíos
  if (!nombre || !email || !mensaje) {
    return res.status(400).json({ error: 'Todos los campos son obligatorios.' });
  }

  // 3. El comando SQL para insertar los datos en la tabla
  // Usamos $1, $2, $3 para evitar ataques de inyección SQL
  const consulta = 'INSERT INTO mensajes(nombre, email, mensaje) VALUES($1, $2, $3) RETURNING *';
  const valores = [nombre, email, mensaje];

  // 4. Ejecutamos la consulta
  try {
    const resultado = await pool.query(consulta, valores);

    // 5. Enviamos una respuesta de éxito (201 = Creado) de vuelta al frontend
    res.status(201).json({
      success: true,
      message: 'Mensaje guardado con éxito',
      data: resultado.rows[0]
    });
  } catch (err) {
    console.error("Error al insertar el mensaje en la base de datos:", err.message);
    res.status(500).json({ error: 'Error interno del servidor.' });
  }
});
// POST /api/login - Autentica a un administrador
app.post('/api/login', async (req, res) => {
  const { usuario, password } = req.body;
  console.log('--- PUNTO DE CONTROL 1: Datos recibidos ---', { usuario, password });
  if (!usuario || !password) {
    return res.status(400).json({ error: 'Usuario y contraseña son obligatorios.' });
  }

  try {
    // 1. Buscar al usuario en la base de datos
    const resultado = await pool.query('SELECT * FROM administradores WHERE usuario = $1', [usuario]);
    const admin = resultado.rows[0];
    console.log('--- PUNTO DE CONTROL 2: Resultado de la base de datos ---', admin);

    if (!admin) { // Si el usuario no existe
      return res.status(401).json({ error: 'Credenciales inválidas.' }); // 401 = No autorizado
    }

    // 2. Comparar la contraseña enviada con el hash guardado
    const passwordValida = await bcrypt.compare(password, admin.password_hash);
    console.log('--- PUNTO DE CONTROL 3: ¿La contraseña es válida? ---', passwordValida);

    // ... después de la validación de la contraseña ...
    if (!passwordValida) {
      return res.status(401).json({ error: 'Credenciales inválidas.' });
    }

    // 3. Si todo es correcto, crear un Token (JWT)
    console.log('--- PUNTO DE CONTROL 3.5: Creando el token ---'); // Punto de control extra
    const JWT_SECRET = 'este-es-un-secreto-mucho-mas-largo-y-seguro-para-proyecto-maiz'; // Un secreto más robusto

    const token = jwt.sign(
      { id: admin.id, usuario: admin.usuario },
      JWT_SECRET,
      { expiresIn: '1h' }
    );

    console.log('--- PUNTO DE CONTROL 4: Token creado ---', token); // Verificamos que se creó

    // 4. Enviar el token de vuelta al frontend
    return res.status(200).json({ success: true, message: 'Login exitoso', token: token });

  } catch (err) {
    console.error("Error en el login:", err.message);
    res.status(500).json({ error: 'Error interno del servidor.' });
  }
});
// POST /api/admin/productos - Crea un nuevo producto (Ruta Protegida)
// Reemplaza la ruta POST de productos con esta
app.post('/api/admin/productos', authMiddleware, upload.single('imagen'), async (req, res) => {
    const { nombre, precio, categoria, descripcion, peso } = req.body;
      
    const imagenPath = req.file ? `uploads/${req.file.filename}` : null;

    if (!nombre || !precio || !descripcion) {
        return res.status(400).json({ error: 'Nombre, precio y descripción son obligatorios.' });
    }

    try {
        const consulta = 'INSERT INTO productos(nombre, precio, categoria, imagen, descripcion, peso) VALUES($1, $2, $3, $4, $5, $6) RETURNING *';
        const valores = [nombre, precio, categoria, imagenPath, descripcion, peso];
        const resultado = await pool.query(consulta, valores);
        res.status(201).json(resultado.rows[0]);
    } catch (err) {
        console.error("Error al crear producto:", err);
        res.status(500).json({ error: 'Error interno del servidor' });
    }
});

// DELETE /api/admin/productos/:id - Elimina un producto (Ruta Protegida)
app.delete('/api/admin/productos/:id', authMiddleware, async (req, res) => {
  const { id } = req.params; // Obtenemos el ID de la URL

  try {
    const resultado = await pool.query('DELETE FROM productos WHERE id = $1 RETURNING *', [id]);

    if (resultado.rowCount === 0) {
      return res.status(404).json({ error: 'Producto no encontrado.' });
    }

    res.json({ success: true, message: 'Producto eliminado', producto: resultado.rows[0] });
  } catch (err) {
    console.error("Error al eliminar producto:", err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});
// GET /api/admin/estadisticas - Devuelve estadísticas del sitio (Ruta Protegida)
app.get('/api/admin/estadisticas', authMiddleware, async (req, res) => {
  try {
    // Ejecutamos todas las consultas en paralelo para mayor eficiencia
    const [productosResult, clientesResult, mensajesResult] = await Promise.all([
      pool.query('SELECT COUNT(*) FROM productos'),
      pool.query('SELECT COUNT(*) FROM clientes'),
      pool.query('SELECT nombre, mensaje, fecha_creacion FROM mensajes ORDER BY fecha_creacion DESC LIMIT 5')
    ]);

    const estadisticas = {
      totalProductos: parseInt(productosResult.rows[0].count),
      totalClientes: parseInt(clientesResult.rows[0].count),
      ultimosMensajes: mensajesResult.rows
    };

    res.json(estadisticas);

  } catch (err) {
    console.error("Error al obtener estadísticas:", err);
    res.status(500).json({ error: 'Error interno del servidor' });
  }
});
// POST /api/clientes/registro - Registra un nuevo cliente
app.post('/api/clientes/registro', async (req, res) => {
  const { nombre, email, password } = req.body;

  if (!nombre || !email || !password) {
    return res.status(400).json({ error: 'Todos los campos son obligatorios.' });
  }

  try {
    // Encriptamos la contraseña antes de guardarla
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const consulta = 'INSERT INTO clientes(nombre, email, password_hash) VALUES($1, $2, $3) RETURNING id, nombre, email';
    const valores = [nombre, email, passwordHash];

    const resultado = await pool.query(consulta, valores);
    res.status(201).json({ success: true, message: 'Cliente registrado con éxito', cliente: resultado.rows[0] });

  } catch (err) {
    // Manejo de error para email duplicado
    if (err.code === '23505') { 
      return res.status(409).json({ error: 'El correo electrónico ya está registrado.' }); // 409 = Conflicto
    }
    console.error("Error al registrar cliente:", err);
    res.status(500).json({ error: 'Error interno del servidor.' });
  }
});

// POST /api/clientes/login - Autentica a un cliente
app.post('/api/clientes/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email y contraseña son obligatorios.' });
  }

  try {
    const resultado = await pool.query('SELECT * FROM clientes WHERE email = $1', [email]);
    const cliente = resultado.rows[0];

    if (!cliente || !(await bcrypt.compare(password, cliente.password_hash))) {
      return res.status(401).json({ error: 'Credenciales inválidas.' });
    }

    // Creamos un token específico para el cliente
    const token = jwt.sign(
      { id: cliente.id, nombre: cliente.nombre, email: cliente.email },
      'este-es-un-secreto-mucho-mas-largo-y-seguro-para-proyecto-maiz', // Usa el mismo secreto que en el login de admin
      { expiresIn: '7d' } // Damos un tiempo de expiración más largo para clientes
    );

    res.json({ success: true, message: 'Login exitoso', token: token });

  } catch (err) {
    console.error("Error en el login de cliente:", err.message);
    res.status(500).json({ error: 'Error interno del servidor.' });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor corriendo exitosamente en http://localhost:${PORT}`);
});