const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

// PostgreSQL 연결
const pool = new Pool({
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
});

// ✅ 회원가입
router.post('/register', async (req, res) => {
  const { email, password, name, birth, gender } = req.body;

  try {
    // 1. 입력값 검증
    if (!email || !password || !name) {
      return res.status(400).json({ message: '필수 항목을 모두 입력해주세요.' });
    }

    if (password.length < 8) {
      return res.status(400).json({ message: '비밀번호는 최소 8자 이상이어야 합니다.' });
    }

    // 2. 중복 확인
    const checkEmail = await pool.query(
      'SELECT email FROM users WHERE email = $1',
      [email]
    );

    if (checkEmail.rows.length > 0) {
      return res.status(400).json({ message: '이미 사용 중인 이메일입니다.' });
    }

    // 3. 비밀번호 해싱
    const hashedPassword = await bcrypt.hash(password, 10);

    // 4. 사용자 등록
    await pool.query(
      'INSERT INTO users (email, password, name, birth, gender) VALUES ($1, $2, $3, $4, $5)',
      [email, hashedPassword, name, birth || null, gender || null]
    );

    // 5. JWT 토큰 생성 (일반 사용자는 isAdmin=false)
    const token = jwt.sign(
      {
        email: email,
        name: name,
        isAdmin: false
      },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '24h' }
    );

    // 6. 응답
    return res.status(201).json({
      success: true,
      message: '회원가입이 완료되었습니다.',
      token,
      user: {
        email: email,
        name: name,
        isAdmin: false
      }
    });

  } catch (error) {
    console.error('Register error:', error);
    return res.status(500).json({ message: '회원가입 중 오류 발생' });
  }
});

// ✅ 로그인
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    // 1. users 테이블에서 사용자 찾기
    const userResult = await pool.query(
      'SELECT email, password, name FROM users WHERE email = $1',
      [email]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({ message: '존재하지 않는 계정입니다.' });
    }

    const user = userResult.rows[0];

    // 2. 비밀번호 검증
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({ message: '비밀번호가 틀렸습니다.' });
    }

    // 3. ✅ 관리자 여부 확인 (admin 테이블 체크)
    const adminResult = await pool.query(
      'SELECT 1 FROM admin WHERE email = $1',
      [email]
    );
    const isAdmin = adminResult.rows.length > 0;

    // 4. JWT 토큰 생성 (isAdmin 포함)
    const token = jwt.sign(
      {
        email: user.email,
        name: user.name,
        isAdmin: isAdmin
      },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '24h' }
    );

    // 5. 응답 (프론트에서 isAdmin 받기)
    return res.status(200).json({
      success: true,
      token,
      user: {
        email: user.email,
        name: user.name,
        isAdmin: isAdmin // ✅ 이것을 프론트에서 받음
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ message: '로그인 중 오류 발생' });
  }
});

module.exports = router;