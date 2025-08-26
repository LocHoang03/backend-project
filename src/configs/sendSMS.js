const twilio = require('twilio');
require('dotenv').config();

const tw = twilio(process.env.ACCOUNT_SID, process.env.AUTH_TOKEN);

async function sendSMS(to, message) {
  try {
    const response = await tw.messages.create({
      body: message,
      from: process.env.PHONE,
      to: to,
    });
  } catch (error) {
    console.log('Lỗi:', error);
  }
}
module.exports = { sendSMS };
