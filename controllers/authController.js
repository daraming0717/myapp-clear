const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const authMiddleware = require('../middleware/authMiddleware');


// 회원가입
exports.register = async (req, res) => {
  try {
    const { email, password, passwordConfirm, name, birthDate, gender } = req.body;

    // 입력값 검증
    if (!email || !password || !passwordConfirm || !name || !birthDate || !gender) {
      return res.status(400).json({ message: '모든 필드를 입력하세요' });
    }

    // 이메일 형식 검증
    if (!validator.isEmail(email)) {
      return res.status(400).json({ message: '유효한 이메일을 입력하세요' });
    }

    // 비밀번호 확인
    if (password !== passwordConfirm) {
      return res.status(400).json({ message: '비밀번호가 일치하지 않습니다' });
    }

    // 비밀번호 강도 검증 (최소 8자만)
    if (!validator.isLength(password, { min: 8 })) {
      return res.status(400).json({
        message: '비밀번호는 최소 8자 이상이어야 합니다',
      });
    }

    // 중복 이메일 확인
    const existingUser = await User.findByEmail(email);
    if (existingUser) {
      return res.status(400).json({ message: '이미 등록된 이메일입니다' });
    }

    // 사용자 생성
    const newUser = await User.create({
      email,
      password,
      name,
      birthDate,
      gender,
    });

    // 이메일 인증 토큰 생성 (24시간 유효)
    const verificationToken = crypto.randomBytes(32).toString('hex');
    const tokenExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await User.saveVerificationToken(email, verificationToken, tokenExpiresAt);

    // 인증 이메일 발송
    const verificationLink = `${process.env.APP_URL}/api/auth/verify-email?token=${verificationToken}`;

    await sendEmail(
      email,
      '이메일 인증을 완료하세요',
      `
        <h2>Mind-Buddy 이메일 인증</h2>
        <p>${name}님, 회원가입을 완료하려면 아래 링크를 클릭하세요.</p>
        <a href="${verificationLink}" style="display:inline-block; padding:10px 20px; background:#667eea; color:white; text-decoration:none; border-radius:5px;">
          이메일 인증하기
        </a>
        <p>링크는 24시간 동안 유효합니다.</p>
      `
    );

    res.status(201).json({
      message: '회원가입 성공! 이메일을 확인하여 인증을 완료하세요.',
    });
  } catch (error) {
    console.error('회원가입 오류:', error);
    res.status(500).json({ message: '서버 오류가 발생했습니다' });
  }
};

// 이메일 인증
exports.verifyEmail = async (req, res) => {
  try {
    const { token } = req.query;

    if (!token) {
      return res.status(400).json({ message: '인증 토큰이 없습니다' });
    }

    const user = await User.findByVerificationToken(token);

    if (!user) {
      return res.status(400).json({
        message: '유효하지 않거나 만료된 인증 토큰입니다',
      });
    }

    await User.verifyEmail(user.email);

    res.status(200).json({
      message: '이메일 인증이 완료되었습니다. 로그인해주세요.',
    });
  } catch (error) {
    console.error('이메일 인증 오류:', error);
    res.status(500).json({ message: '서버 오류가 발생했습니다' });
  }
};

// 로그인
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: '이메일과 비밀번호를 입력하세요' });
    }

    const user = await User.findByEmail(email);

    if (!user) {
      return res.status(401).json({ message: '이메일 또는 비밀번호가 틀렸습니다' });
    }

    // 이메일 인증 여부 확인
    if (!user.email_verified) {
      return res.status(401).json({
        message: '이메일 인증을 완료해주세요.',
      });
    }

    const passwordMatch = await User.validatePassword(password, user.password);

    if (!passwordMatch) {
      return res.status(401).json({ message: '이메일 또는 비밀번호가 틀렸습니다' });
    }

    const token = jwt.sign({ email: user.email }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRE,
    });

    res.status(200).json({
      message: '로그인 성공',
      token,
      user: {
        email: user.email,
        name: user.name,
      },
    });
  } catch (error) {
    console.error('로그인 오류:', error);
    res.status(500).json({ message: '서버 오류가 발생했습니다' });
  }
};

// 비밀번호 변경 API
router.post('/change-password', authMiddleware, async (req, res) => {
  try {
    const { password } = req.body;
    const userId = req.user.id;

    if (!password || password.length < 6) {
      return res.status(400).json({ success: false, message: '비밀번호는 6자 이상이어야 합니다!' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    
    // DB에서 사용자 비밀번호 업데이트
    await User.update(
      { password: hashedPassword },
      { where: { id: userId } }
    );

    res.json({ success: true, message: '비밀번호가 변경되었습니다!' });
  } catch (err) {
    res.status(500).json({ success: false, message: '서버 오류' });
  }
});
