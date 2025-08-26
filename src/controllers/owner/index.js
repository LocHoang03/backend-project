const AsyncHandler = require('express-async-handler');
const {
  getFirestore,
  collection,
  getDocs,
  query,
  where,
  doc,
  setDoc,
  getDoc,
  addDoc,
  serverTimestamp,
  updateDoc,
  or,
  orderBy,
} = require('firebase/firestore');
const { app } = require('../../models/db');
const { sendSMS } = require('../../configs/sendSMS');
const ErrorResponse = require('../../helper/errorResponse');
const emailSignupTemplate = require('../../configs/mailSignupText');
const db = getFirestore(app);
const transporter = require('../../configs/nodeMailer');
require('dotenv').config();

exports.getAllEmployee = AsyncHandler(async (req, res, next) => {
  const employees = collection(db, 'employees');
  const queryData = query(
    employees,
    where('isDeleted', '==', false),
    orderBy('createdAt', 'desc'),
  );
  const employeesData = await getDocs(queryData);
  const data = employeesData.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  res.status(200).json({
    data: data,
  });
});

exports.getEmployeeById = AsyncHandler(async (req, res, next) => {
  const { employeeId } = req.params;

  const employee = doc(db, 'employees', employeeId);
  const employeeData = await getDoc(employee);

  if (!employeeData.exists()) {
    return res.status(404).json({
      success: false,
      message: `Không tìm thấy nhân sự với id ${employeeId}`,
    });
  }

  const { password, ...employeeDataReturn } = employeeData.data();

  const data = { id: employeeData.id, ...employeeDataReturn };

  res.status(200).json({
    success: true,
    data,
  });
});

exports.postLogin = AsyncHandler(async (req, res, next) => {
  const employees = collection(db, 'employees');
  const owner = query(
    employees,
    where('role', 'in', ['owner', 'administrator']),
    where('phone', '==', req.body.phone),
  );
  const employeesData = await getDocs(owner);
  const data = employeesData.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  }));
  if (data.length) {
    return res.status(200).json({
      success: true,
      userId: data[0].id,
    });
  } else {
    return res.status(401).json({
      success: false,
    });
  }
});

exports.postCodeLogin = async (req, res, next) => {
  const { id } = req.body;

  const randomCode = Math.floor(100000 + Math.random() * 900000).toString();

  const user = doc(collection(db, 'employees'), id);
  await setDoc(user, { code: randomCode }, { merge: true });

  const userData = await getDoc(user);

  if (!userData.exists) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }

  const phone = userData.data().phone;

  if (!phone) {
    return res
      .status(400)
      .json({ success: false, message: 'Số điện thoại không tồn tại' });
  }
  await sendSMS('+84' + phone.slice(1), `Mã của bạn là: ${randomCode}`);

  res.json({ success: true });
};

exports.postCheckCode = async (req, res, next) => {
  const { code, id } = req.body;

  const user = doc(db, 'employees', id);
  const dataUser = await getDoc(user);

  if (dataUser.exists() && dataUser.data().code === code) {
    const data = { id: dataUser.id, ...dataUser.data() };
    const { password, ...userData } = data;

    return res.status(200).json({
      success: true,
      userData: userData,
    });
  } else {
    return res.status(401).json({
      success: false,
      message: 'Sai mã xác thực hoặc không tồn tại người dùng',
    });
  }
};

// CRUD employee

exports.createEmployee = AsyncHandler(async (req, res, next) => {
  const employees = collection(db, 'employees');

  const employee = query(
    employees,
    or(
      where('email', '==', req.body.email),
      where('phone', '==', req.body.phone),
    ),
  );
  const employeesData = await getDocs(employee);
  const data = employeesData.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  }));
  if (data.length > 0) {
    return next(
      new ErrorResponse('Email hoặc số điện thoại này đã được đăng ký!!', 401),
    );
  }
  const workSchedule = JSON.parse(req.body.workSchedule);
  const filter = Object.fromEntries(
    Object.entries(workSchedule).filter(([k, v]) => v.enabled === true),
  );

  const employeeData = {
    name: req.body.name,
    gender: req.body.gender,
    role: req.body.role,
    phone: req.body.phone,
    email: req.body.email,
    workSchedule: filter,
    dob: new Date(req.body.dob),
    status: 'Active',
    createdAt: serverTimestamp(),
  };

  const newUser = await addDoc(collection(db, 'employees'), employeeData);
  await addDoc(collection(db, 'messages'), {
    roomId: newUser.id,
    userId: newUser.id,
    ownerId: req.body.ownerId,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (newUser) {
    try {
      transporter.sendMail({
        from: `${process.env.EMAIL_USERNAME}`,
        to: req.body.email,
        subject: 'Yêu cầu đăng ký tài khoản nhân sự cho bạn',
        html: emailSignupTemplate(`${req.body.email}`, newUser.id),
      });
      return res.status(200).json({
        success: true,
        message: 'Tạo nhân sự thành công.',
        data: {
          id: newUser.id,
          ...employeeData,
        },
      });
    } catch (error) {
      return next(new ErrorResponse('Đã xảy ra lỗi khi gửi email.', 500));
    }
  } else {
    return next(
      new ErrorResponse('Server đang gặp sự cố, vui lòng thử lại sau!!', 401),
    );
  }
});

exports.updateEmployee = AsyncHandler(async (req, res, next) => {
  const employees = collection(db, 'employees');
  const employeeId = req.params.userId;

  const employeeExist = await getDoc(doc(db, 'employees', employeeId));
  if (!employeeExist.exists()) {
    return next(
      new ErrorResponse(`Không thể tìm thấy nhân sự id ${employeeId}!!`, 401),
    );
  }

  const employee = query(
    employees,
    or(
      where('email', '==', req.body.email),
      where('phone', '==', req.body.phone),
    ),
  );
  const employeesData = await getDocs(employee);
  const data = employeesData.docs
    .map((doc) => ({ id: doc.id, ...doc.data() }))
    .filter((doc) => doc.id !== employeeId);

  if (data.length > 0) {
    return next(
      new ErrorResponse('Email hoặc số điện thoại này đã được đăng ký!!', 401),
    );
  }

  let filter;
  if (req.body.workSchedule) {
    const workSchedule = JSON.parse(req.body.workSchedule);
    filter = Object.fromEntries(
      Object.entries(workSchedule).filter(([k, v]) => v.enabled === true),
    );
  }

  const updatedData = {
    name: req.body.name || employeeExist.data().name,
    gender: req.body.gender || employeeExist.data().gender,
    role: req.body.role || employeeExist.data().role,
    phone: req.body.phone || employeeExist.data().phone,
    email: req.body.email || employeeExist.data().email,
    workSchedule: filter || employeeExist.data().workSchedule,
    dob: req.body.dob ? new Date(req.body.dob) : employeeExist.data().dob,
    status: req.body.status || employeeExist.data().status,
    isDeleted: false,
    updatedAt: serverTimestamp(),
  };

  await updateDoc(doc(db, 'employees', employeeId), updatedData);

  res.status(200).json({
    success: true,
    message: `Cập nhật nhân sự ${employeeId} thành công.`,
    data: {
      id: employeeId,
      ...updatedData,
    },
  });
});

exports.deleteEmployee = AsyncHandler(async (req, res, next) => {
  const employeeId = req.params.userId;

  const employeeExist = await getDoc(doc(db, 'employees', employeeId));
  if (!employeeExist.exists()) {
    return next(
      new ErrorResponse(`Không thể tìm thấy nhân sự id ${employeeId}!!`, 404),
    );
  }

  await updateDoc(doc(db, 'employees', employeeId), {
    isDeleted: true,
    updatedAt: serverTimestamp(),
  });

  res.status(201).json({
    success: true,
    message: `Xóa nhân sự ${employeeId} thành công.`,
  });
});

// task
exports.createTask = AsyncHandler(async (req, res, next) => {
  const createdByData = await getDoc(doc(db, 'employees', req.body.createdBy));
  if (!createdByData.exists()) {
    return next(
      new ErrorResponse(
        `Không tìm thấy người tạo id ${req.body.createdBy}`,
        404,
      ),
    );
  }

  const assignedToData = await getDoc(
    doc(db, 'employees', req.body.assignedTo),
  );
  if (!assignedToData.exists()) {
    return next(
      new ErrorResponse(
        `Không tìm thấy nhân sự được giao id ${req.body.assignedTo}`,
        404,
      ),
    );
  }

  const taskData = {
    title: req.body.title,
    status: 'in-progress',
    priority: req.body.priority,
    description: req.body.description,
    assignedTo: req.body.assignedTo,
    dueDate: new Date(req.body.dueDate),
    createdBy: req.body.createdBy,
    createdAt: serverTimestamp(),
  };

  const newTask = await addDoc(collection(db, 'tasks'), taskData);

  const createdByDataReturn = { id: createdByData.id, ...createdByData.data() };
  const assignedToDataReturn = {
    id: assignedToData.id,
    ...assignedToData.data(),
  };
  if (newTask) {
    return res.status(200).json({
      success: true,
      message: 'Tạo công việc thành công.',
      data: {
        id: newTask.id,
        ...taskData,
        createdBy: createdByDataReturn,
        assignedTo: assignedToDataReturn,
      },
    });
  } else {
    return next(
      new ErrorResponse('Server đang gặp sự cố, vui lòng thử lại sau!!', 401),
    );
  }
});

exports.updateTask = AsyncHandler(async (req, res, next) => {
  const taskId = req.params.taskId;
  const task = doc(db, 'tasks', taskId);

  const createdByData = await getDoc(doc(db, 'employees', req.body.createdBy));
  if (!createdByData.exists()) {
    return next(
      new ErrorResponse(
        `Không tìm thấy người tạo id ${req.body.createdBy}`,
        404,
      ),
    );
  }

  const assignedToData = await getDoc(
    doc(db, 'employees', req.body.assignedTo),
  );
  if (!assignedToData.exists()) {
    return next(
      new ErrorResponse(
        `Không tìm thấy nhân sự được giao id ${req.body.assignedTo}`,
        404,
      ),
    );
  }

  const taskData = await getDoc(task);
  if (!taskData.exists()) {
    return next(
      new ErrorResponse(`Không tìm thấy công việc id ${taskId}`, 404),
    );
  }

  const updatedData = {
    title: req.body.title || taskData.data().title,
    description: req.body.description || taskData.data().description,
    priority: req.body.priority || taskData.data().priority,
    status: taskData.data().status,
    assignedTo: req.body.assignedTo || taskData.data().assignedTo,
    dueDate: new Date(req.body.dueDate) || taskData.data().dueDate,
    createdBy: req.body.createdBy || taskData.data().createdBy,
    updatedAt: serverTimestamp(),
  };

  await updateDoc(doc(db, 'tasks', taskId), updatedData);
  const createdByDataReturn = { id: createdByData.id, ...createdByData.data() };
  const assignedToDataReturn = {
    id: assignedToData.id,
    ...assignedToData.data(),
  };
  res.status(201).json({
    success: true,
    message: `Cập nhật công việc ${taskId} thành công.`,
    data: {
      id: taskId,
      ...updatedData,
      tedBy: createdByDataReturn,
      assignedTo: assignedToDataReturn,
    },
  });
});

exports.deleteTask = AsyncHandler(async (req, res, next) => {
  const taskId = req.params.taskId;

  const taskExist = await getDoc(doc(db, 'tasks', taskId));
  if (!taskExist.exists()) {
    return next(
      new ErrorResponse(`Không thể tìm thấy task id ${taskId}!!`, 404),
    );
  }

  await updateDoc(doc(db, 'tasks', taskId), {
    isDeleted: true,
    updatedAt: serverTimestamp(),
  });

  res.status(201).json({
    success: true,
    message: `Xóa task ${taskId} thành công.`,
  });
});

exports.confirmTask = AsyncHandler(async (req, res, next) => {
  const taskId = req.params.taskId;

  const taskExist = await getDoc(doc(db, 'tasks', taskId));
  if (!taskExist.exists()) {
    return next(
      new ErrorResponse(`Không thể tìm thấy task id ${taskId}!!`, 404),
    );
  }

  await updateDoc(doc(db, 'tasks', taskId), {
    status: req.body.status,
    updatedAt: serverTimestamp(),
  });

  res.status(201).json({
    success: true,
    message: `Cập nhật task ${taskId} thành công.`,
  });
});
