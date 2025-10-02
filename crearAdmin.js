const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const pool = new Pool({
  user: 'postgres',
  host: 'localhost',
  database: 'proyectomaiz_db',
  password: 'luisfer132826', 
  port: 1326,
});

async function crearAdmin() {
  const usuario = 'admin';
  const passwordPlano = 'password123'; 

  // Encriptamos la contraseña
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash(passwordPlano, salt);

  // Guardamos en la base de datos
  try {
    await pool.query('INSERT INTO administradores(usuario, password_hash) VALUES($1, $2)', [usuario, passwordHash]);
    console.log(`✅ Administrador '${usuario}' creado con éxito.`);
  } catch (error) {
    console.error("Error al crear el administrador:", error.message);
  } finally {
    pool.end();
  }
}

crearAdmin();