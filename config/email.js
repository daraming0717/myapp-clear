require('dotenv').config();
const nodemailer = require('nodemailer');
const { SESClient, SendRawEmailCommand } = require('@aws-sdk/client-ses');

const sesClient = new SESClient({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const transporter = nodemailer.createTransport({
  SES: {
    ses: sesClient,
    aws: { SendRawEmailCommand },
  },
});

async function sendEmail(to, subject, html) {
  try {
    const result = await transporter.sendMail({
      from: process.env.AWS_SES_FROM,
      to,
      subject,
      html,
    });
    console.log('✅ 이메일 발송 성공:', result.messageId);
    return result;
  } catch (err) {
    console.error('❌ 이메일 발송 실패:', err);
    throw err;
  }
}

module.exports = { sendEmail };
