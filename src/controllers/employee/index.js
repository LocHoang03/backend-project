const AsyncHandler = require('express-async-handler');
const { app } = require('../../models/db');
const {
  getFirestore,
  collection,
  getDoc,
  updateDoc,
  doc,
  getDocs,
  where,
  query,
  setDoc,
} = require('firebase/firestore');
const ErrorResponse = require('../../helper/errorResponse');
const bcrypt = require('bcryptjs');
const db = getFirestore(app);
const transporter = require('../../configs/nodeMailer');
const emailVerifyTemplate = require('../../configs/mailVerify');
require('dotenv').config();

exports.createAccount = AsyncHandler(async (req, res, next) => {
  const user = doc(collection(db, 'employees'), req.params.userId);
  const userData = await getDoc(user);

  if (!userData.exists()) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }

  try {
    const hashPassword = await bcrypt.hash(req.body.password, 12);
    await updateDoc(user, {
      username: req.body.username,
      password: hashPassword,
    });

    return res.status(200).json({
      success: true,
      message: 'Tạo tài khoản thành công.',
    });
  } catch (error) {
    return next(new ErrorResponse('Đã xảy ra lỗi!!.', 500));
  }
});

exports.postLogin = AsyncHandler(async (req, res, next) => {
  const { username, password } = req.body;
  const employee = collection(db, 'employees');
  const qr = query(employee, where('username', '==', username));
  const queryData = await getDocs(qr);

  if (queryData.empty) {
    return res.status(401).json({
      success: false,
      message: 'Thông tin tài khoản hoặc mật khẩu không chính xác!!',
    });
  }

  const userDoc = queryData.docs[0];
  const userData = userDoc.data();

  const isPasswordValid = await bcrypt.compare(password, userData.password);
  if (!isPasswordValid) {
    return res.status(401).json({
      success: false,
      message: 'Thông tin tài khoản hoặc mật khẩu không chính xác!!',
    });
  }

  return res.status(200).json({
    success: true,
    userId: userDoc.id,
    email: userData.email,
  });
});

exports.postCodeLogin = AsyncHandler(async (req, res, next) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ success: false, message: 'Không có email!' });
  }

  const randomCode = Math.floor(100000 + Math.random() * 900000).toString();

  const employee = collection(db, 'employees');
  const qr = query(employee, where('email', '==', email));
  const queryData = await getDocs(qr);

  if (queryData.empty) {
    return res
      .status(404)
      .json({ success: false, message: 'User không tồn tại' });
  }

  const userDoc = queryData.docs[0];
  const userRef = doc(db, 'employees', userDoc.id);

  await setDoc(userRef, { codeEmail: randomCode }, { merge: true });

  await transporter.sendMail({
    from: process.env.EMAIL_USERNAME,
    to: email,
    subject: 'Yêu cầu lấy mã xác thực tài khoản cho bạn',
    html: emailVerifyTemplate(randomCode),
  });

  return res.json({ success: true });
});

exports.postCheckCode = AsyncHandler(async (req, res, next) => {
  const { code, email } = req.body;

  const employee = collection(db, 'employees');
  const qr = query(employee, where('email', '==', email));
  const queryData = await getDocs(qr);

  if (queryData.empty) {
    return res.status(404).json({
      success: false,
      message: 'Người dùng không tồn tại',
    });
  }

  const userDoc = queryData.docs[0];
  const userData = userDoc.data();

  if (userData.codeEmail !== code) {
    return res.status(401).json({
      success: false,
      message: 'Sai mã xác thực',
    });
  }

  const { password, codeEmail, ...userDataReturn } = {
    id: userDoc.id,
    ...userData,
  };

  return res.status(200).json({
    success: true,
    userData: userDataReturn,
  });
});
