const router = require('express').Router();
const {
  getAllTask,
  getMessage,
  updateMessage,
  changePassword,
  updateProfile,
} = require('../../controllers/common/index');
const multer = require('multer');

const storage = multer.memoryStorage();
const upload = multer({ storage });

router.route('/get-all-tasks').get(getAllTask);
router.route('/message/:userId').post(getMessage);
router.route('/send-chat').post(updateMessage);
router.route('/change-profile/:userId').post(upload.none(), updateProfile);

router.route('/change/:userId').post(upload.none(), changePassword);

module.exports = router;
