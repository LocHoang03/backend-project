const router = require('express').Router();
const multer = require('multer');
const { createAccount, postCheckCode } = require('../../controllers/employee');
const { postLogin, postCodeLogin } = require('../../controllers/employee');

const storage = multer.memoryStorage();
const upload = multer({ storage });

router.route('/create/:userId').post(upload.none(), createAccount);
router.route('/login').post(postLogin);
router.route('/verify-code').post(postCodeLogin);
router.route('/check-code').post(postCheckCode);

module.exports = router;
