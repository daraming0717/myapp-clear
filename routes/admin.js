const express = require('express');
const router = express.Router();
const { Pool } = require('pg');
const authMiddleware = require('../authMiddleware');

// PostgreSQL 연결
const pool = new Pool({
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
});

// 관리자 여부 체크 미들웨어
const adminOnly = async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT 1 FROM admin WHERE email = $1',
      [req.user.email]
    );
    
    if (result.rows.length === 0) {
      return res.status(403).json({ message: '관리자 권한이 필요합니다.' });
    }
    next();
  } catch (error) {
    res.status(500).json({ message: '권한 확인 중 오류 발생' });
  }
};

// 회원 목록 조회
router.get('/users', authMiddleware, adminOnly, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT email, name, created_at, email_verified FROM users ORDER BY created_at DESC'
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ message: '회원 조회 중 오류 발생' });
  }
});

// 회원 삭제
router.delete('/users/:email', authMiddleware, adminOnly, async (req, res) => {
  const { email } = req.params;

  try {
    await pool.query('DELETE FROM users WHERE email = $1', [email]);
    res.json({ message: '회원이 삭제되었습니다.' });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ message: '삭제 중 오류 발생' });
  }
});

// 회원을 관리자로 승격
router.post('/users/:email/promote', authMiddleware, adminOnly, async (req, res) => {
  const { email } = req.params;

  try {
    // 이미 관리자인지 확인
    const checkAdmin = await pool.query(
      'SELECT 1 FROM admin WHERE email = $1',
      [email]
    );

    if (checkAdmin.rows.length > 0) {
      return res.status(400).json({ message: '이미 관리자입니다.' });
    }

    // 사용자가 존재하는지 확인
    const checkUser = await pool.query(
      'SELECT 1 FROM users WHERE email = $1',
      [email]
    );

    if (checkUser.rows.length === 0) {
      return res.status(404).json({ message: '사용자를 찾을 수 없습니다.' });
    }

    // admin 테이블에 추가
    await pool.query(
      'INSERT INTO admin (email, role) VALUES ($1, $2)',
      [email, 'ADMIN']
    );

    res.json({ message: '관리자로 승격되었습니다.' });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ message: '승격 중 오류 발생' });
  }
});

// 관리자 권한 제거
router.post('/users/:email/demote', authMiddleware, adminOnly, async (req, res) => {
  const { email } = req.params;

  try {
    // 자기 자신은 권한 제거 불가
    if (email === req.user.email) {
      return res.status(400).json({ message: '자신의 관리자 권한을 제거할 수 없습니다.' });
    }

    await pool.query('DELETE FROM admin WHERE email = $1', [email]);
    res.json({ message: '관리자 권한이 제거되었습니다.' });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ message: '권한 제거 중 오류 발생' });
  }
});

// 챗봇 목록 조회
router.get('/chatbots', authMiddleware, adminOnly, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT serial_no, chatbot_name FROM chatbot ORDER BY serial_no DESC'
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ message: '챗봇 조회 중 오류 발생' });
  }
});

// 챗봇 삭제
router.delete('/chatbots/:serialNo', authMiddleware, adminOnly, async (req, res) => {
  const { serialNo } = req.params;

  try {
    await pool.query('DELETE FROM chatbot WHERE serial_no = $1', [serialNo]);
    res.json({ message: '챗봇이 삭제되었습니다.' });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ message: '삭제 중 오류 발생' });
  }
});

// 보호자 목록 조회
router.get('/guardians', authMiddleware, adminOnly, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT guardian_phone, guardian_name FROM guardian ORDER BY guardian_phone'
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ message: '보호자 조회 중 오류 발생' });
  }
});

// 보호자 삭제
router.delete('/guardians/:phone', authMiddleware, adminOnly, async (req, res) => {
  const { phone } = req.params;

  try {
    await pool.query('DELETE FROM guardian WHERE guardian_phone = $1', [phone]);
    res.json({ message: '보호자가 삭제되었습니다.' });
  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({ message: '삭제 중 오류 발생' });
  }
});

module.exports = router;