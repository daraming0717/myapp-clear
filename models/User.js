// C:\myapp\models\User.js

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

  static async validatePassword(plainPassword, hashedPassword) {
    return bcrypt.compare(plainPassword, hashedPassword);
  }

  // 이메일 인증 토큰 저장
  static async saveVerificationToken(email, token, expiresAt) {
    await pool.query(
      `UPDATE users
       SET verification_token = $1,
           token_expires_at = $2
       WHERE email = $3`,
      [token, expiresAt, email]
    );
  }

  // 토큰으로 사용자 찾기
  static async findByVerificationToken(token) {
    const result = await pool.query(
      `SELECT * FROM users
       WHERE verification_token = $1
         AND token_expires_at > NOW()`,
      [token]
    );
    return result.rows[0];
  }

  // 이메일 인증 처리
  static async verifyEmail(email) {
    const result = await pool.query(
      `UPDATE users
       SET email_verified = TRUE,
           verification_token = NULL,
           token_expires_at = NULL
       WHERE email = $1
       RETURNING email, name`,
      [email]
    );
    return result.rows[0];
  }
}

module.exports = User;
