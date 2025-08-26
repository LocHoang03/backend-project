const router = require('express').Router();
const {
  getAllEmployee,
  postLogin,
  postCodeLogin,
  postCheckCode,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  createTask,
  updateTask,
  deleteTask,
  confirmTask,
  getEmployeeById,
} = require('../../controllers/owner/index');
const multer = require('multer');

const storage = multer.memoryStorage();
const upload = multer({ storage });

router.route('/employees').get(getAllEmployee);
router.route('/login').post(postLogin);
router.route('/verify-code').post(postCodeLogin);
router.route('/check-code').post(postCheckCode);
router.route('/get-employee').get(getEmployeeById);

router.route('/create-employee').post(upload.none(), createEmployee);
router.route('/update-employee/:userId').put(upload.none(), updateEmployee);
router.route('/delete-employee/:userId').put(deleteEmployee);
router.route('/create-task').post(upload.none(), createTask);
router.route('/update-task/:taskId').put(upload.none(), updateTask);
router.route('/delete-task/:taskId').put(deleteTask);
router.route('/confirm-task/:taskId').put(upload.none(), confirmTask);

module.exports = router;
