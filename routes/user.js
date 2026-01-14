const pool = require('../config/database');
const bcrypt = require('bcryptjs');

class User {
  static async findByEmail(email) {
    const result = await pool.query(
      'SELECT * FROM users WHERE email = $1',
      [email]
    );
    return result.rows[0];
  }

  static async create(userData) {
    const { email, password, name, birthDate, gender } = userData;
    const hashedPassword = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users (email, password, name, birth, gender)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING email, name`,
      [email, hashedPassword, name, birthDate, gender]
    );

    return result.rows[0];
  }

  static async validatePassword(plain, hashed) {
    return bcrypt.compare(plain, hashed);
  }
}

module.exports = User;
