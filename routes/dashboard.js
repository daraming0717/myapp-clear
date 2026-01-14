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

// 사용자의 대화 및 분석 데이터 조회
router.get('/conversations', authMiddleware, async (req, res) => {
  try {
    const email = req.user.email;

    // 1. 사용자의 모든 대화 조회
    const conversationsResult = await pool.query(
      `SELECT conversation_id, question, answer, created_at 
       FROM conversation 
       WHERE email = $1 
       ORDER BY created_at DESC`,
      [email]
    );

    // 2. 각 대화의 감정 분석 조회
    const analysisResult = await pool.query(
      `SELECT a.conversation_id, a.score, e.emotion_type, a.analyzed_at
       FROM analysis a
       JOIN emotion e ON a.emotion_id = e.emotion_id
       WHERE a.conversation_id IN (
         SELECT conversation_id FROM conversation WHERE email = $1
       )`,
      [email]
    );

    // 응답
    return res.json({
      conversations: conversationsResult.rows,
      analysis: analysisResult.rows
    });

  } catch (error) {
    console.error('Error:', error);
    return res.status(500).json({ message: '데이터 조회 중 오류 발생' });
  }
});

// 새로운 대화 저장
router.post('/conversation', authMiddleware, async (req, res) => {
  try {
    const { question, answer, emotion_id, score } = req.body;
    const email = req.user.email;

    // 1. conversation 테이블에 저장
    const convResult = await pool.query(
      `INSERT INTO conversation (email, question, answer)
       VALUES ($1, $2, $3)
       RETURNING conversation_id`,
      [email, question, answer]
    );

    const conversationId = convResult.rows[0].conversation_id;

    // 2. analysis 테이블에 저장 (감정 분석)
    if (emotion_id && score !== undefined) {
      await pool.query(
        `INSERT INTO analysis (conversation_id, emotion_id, score)
         VALUES ($1, $2, $3)`,
        [conversationId, emotion_id, score]
      );
    }

    return res.status(201).json({
      success: true,
      message: '대화가 저장되었습니다.',
      conversation_id: conversationId
    });

  } catch (error) {
    console.error('Error:', error);
    return res.status(500).json({ message: '대화 저장 중 오류 발생' });
  }
});

// 감정 분석 통계
router.get('/emotion-stats', authMiddleware, async (req, res) => {
  try {
    const email = req.user.email;

    const result = await pool.query(
      `SELECT e.emotion_type, COUNT(*) as count, AVG(a.score) as avg_score
       FROM analysis a
       JOIN emotion e ON a.emotion_id = e.emotion_id
       WHERE a.conversation_id IN (
         SELECT conversation_id FROM conversation WHERE email = $1
       )
       GROUP BY e.emotion_type, e.emotion_id
       ORDER BY count DESC`,
      [email]
    );

    return res.json(result.rows);

  } catch (error) {
    console.error('Error:', error);
    return res.status(500).json({ message: '통계 조회 중 오류 발생' });
  }
});

// 기간별 감정 분석
router.get('/emotion-timeline', authMiddleware, async (req, res) => {
  try {
    const email = req.user.email;
    const days = req.query.days || 7;

    const result = await pool.query(
      `SELECT 
         DATE(c.created_at) as date,
         e.emotion_type,
         COUNT(*) as count
       FROM conversation c
       JOIN analysis a ON c.conversation_id = a.conversation_id
       JOIN emotion e ON a.emotion_id = e.emotion_id
       WHERE c.email = $1 AND c.created_at >= NOW() - INTERVAL '${days} days'
       GROUP BY DATE(c.created_at), e.emotion_type
       ORDER BY date DESC`,
      [email]
    );

    return res.json(result.rows);

  } catch (error) {
    console.error('Error:', error);
    return res.status(500).json({ message: '타임라인 조회 중 오류 발생' });
  }
});

module.exports = router;