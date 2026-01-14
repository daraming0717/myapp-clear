require('dotenv').config();

const { Pool } = require('pg');

const pool = new Pool({
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
});

async function initDatabase() {
  try {
    console.log('🗑️  기존 테이블 삭제 중...');

    // 0. 기존 테이블 전체 삭제 (FK 순서 중요)
    await pool.query('DROP TABLE IF EXISTS analysis CASCADE');
    await pool.query('DROP TABLE IF EXISTS conversation CASCADE');
    await pool.query('DROP TABLE IF EXISTS register CASCADE');
    await pool.query('DROP TABLE IF EXISTS manage CASCADE');
    await pool.query('DROP TABLE IF EXISTS emotion CASCADE');
    await pool.query('DROP TABLE IF EXISTS admin CASCADE');
    await pool.query('DROP TABLE IF EXISTS chatbot CASCADE');
    await pool.query('DROP TABLE IF EXISTS guardian CASCADE');
    await pool.query('DROP TABLE IF EXISTS users CASCADE');
    
    console.log('✓ 기존 테이블 삭제 완료\n');

    // 1. users 테이블
    await pool.query(`
      CREATE TABLE users (
        email               VARCHAR(100) PRIMARY KEY,
        password            VARCHAR(255) NOT NULL,
        name                VARCHAR(50)  NOT NULL,
        birth               DATE,
        gender              VARCHAR(10),
        created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        email_verified      BOOLEAN DEFAULT FALSE,
        verification_token  VARCHAR(500),
        token_expires_at    TIMESTAMP
      );
    `);
    console.log('✓ users 테이블 생성 완료');

    // 2. guardian 테이블
    await pool.query(`
      CREATE TABLE guardian (
        guardian_phone VARCHAR(20) PRIMARY KEY,
        guardian_name  VARCHAR(50) NOT NULL
      );
    `);
    console.log('✓ guardian 테이블 생성 완료');

    // 3. chatbot 테이블
    await pool.query(`
      CREATE TABLE chatbot (
        serial_no     INT PRIMARY KEY,
        chatbot_name  VARCHAR(50) NOT NULL
      );
    `);
    console.log('✓ chatbot 테이블 생성 완료');

    // 4. emotion 테이블
    await pool.query(`
      CREATE TABLE emotion (
        emotion_id   INT PRIMARY KEY,
        emotion_type VARCHAR(20) NOT NULL
      );
    `);
    console.log('✓ emotion 테이블 생성 완료');

    // 5. admin 테이블
    await pool.query(`
      CREATE TABLE admin (
        email       VARCHAR(100) PRIMARY KEY,
        role        VARCHAR(20) NOT NULL DEFAULT 'ADMIN',
        created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_admin_user
          FOREIGN KEY (email) REFERENCES users(email) ON DELETE CASCADE
      );
    `);
    console.log('✓ admin 테이블 생성 완료');

    // 6. manage 테이블 (사용자-보호자 관계)
    await pool.query(`
      CREATE TABLE manage (
        email           VARCHAR(100) PRIMARY KEY,
        guardian_phone  VARCHAR(20) NOT NULL,
        managed_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_manage_user
          FOREIGN KEY (email) REFERENCES users(email) ON DELETE CASCADE,
        CONSTRAINT fk_manage_guardian
          FOREIGN KEY (guardian_phone) REFERENCES guardian(guardian_phone) ON DELETE CASCADE
      );
    `);
    console.log('✓ manage 테이블 생성 완료');

    // 7. register 테이블 (사용자-챗봇 관계)
    await pool.query(`
      CREATE TABLE register (
        email          VARCHAR(100) PRIMARY KEY,
        serial_no      INT NOT NULL,
        registered_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_register_user
          FOREIGN KEY (email) REFERENCES users(email) ON DELETE CASCADE,
        CONSTRAINT fk_register_chatbot
          FOREIGN KEY (serial_no) REFERENCES chatbot(serial_no) ON DELETE CASCADE
      );
    `);
    console.log('✓ register 테이블 생성 완료');

    // 8. conversation 테이블 (사용자-챗봇 대화)
    await pool.query(`
      CREATE TABLE conversation (
        conversation_id BIGSERIAL PRIMARY KEY,
        question        TEXT NOT NULL,
        answer          TEXT NOT NULL,
        created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        email           VARCHAR(100) NOT NULL,
        CONSTRAINT fk_conversation_user
          FOREIGN KEY (email) REFERENCES users(email) ON DELETE CASCADE
      );
    `);
    console.log('✓ conversation 테이블 생성 완료');

    // 9. analysis 테이블 (대화 감정 분석)
    await pool.query(`
      CREATE TABLE analysis (
        conversation_id BIGINT PRIMARY KEY,
        emotion_id      INT NOT NULL,
        score           NUMERIC(3,2),
        analyzed_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_analysis_conversation
          FOREIGN KEY (conversation_id) REFERENCES conversation(conversation_id) ON DELETE CASCADE,
        CONSTRAINT fk_analysis_emotion
          FOREIGN KEY (emotion_id) REFERENCES emotion(emotion_id) ON DELETE CASCADE
      );
    `);
    console.log('✓ analysis 테이블 생성 완료');

    // 기본 감정 데이터 삽입
    console.log('\n📝 기본 감정 데이터 삽입 중...');
    await pool.query(`
      INSERT INTO emotion (emotion_id, emotion_type) VALUES
      (1, '행복'),
      (2, '슬픔'),
      (3, '분노'),
      (4, '불안'),
      (5, '스트레스'),
      (6, '중립')
      ON CONFLICT DO NOTHING;
    `);
    console.log('✓ 기본 감정 데이터 삽입 완료');

    console.log('\n✅ 모든 테이블이 성공적으로 생성되었습니다!');
    console.log('\n📊 테이블 구조:');
    console.log('  users ← admin, manage, register, conversation');
    console.log('  guardian ← manage');
    console.log('  chatbot ← register');
    console.log('  conversation → analysis → emotion');

    process.exit(0);

  } catch (error) {
    console.error('✗ 데이터베이스 초기화 실패:', error);
    process.exit(1);
  }
}

initDatabase();