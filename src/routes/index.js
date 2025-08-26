const router = require('express').Router();
const employeeRouter = require('./employee/index');
const ownerRouter = require('./owner/index');
const commonRouter = require('./common/index');

router.use('/employees', employeeRouter);
router.use('/owner', ownerRouter);
router.use('/', commonRouter);

module.exports = router;
