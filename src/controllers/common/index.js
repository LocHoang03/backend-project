const AsyncHandler = require('express-async-handler');
const {
  getFirestore,
  collection,
  getDocs,
  getDoc,
  doc,
  query,
  where,
  orderBy,
  updateDoc,
  or,
  serverTimestamp,
} = require('firebase/firestore');
const { app } = require('../../models/db');
const db = getFirestore(app);
const bcrypt = require('bcryptjs');

require('dotenv').config();

exports.getAllTask = AsyncHandler(async (req, res, next) => {
  const tasks = collection(db, 'tasks');
  const queryData = query(
    tasks,
    orderBy('createdAt', 'desc'),
    orderBy('dueDate', 'asc'),
  );
  const tasksData = await getDocs(queryData);

  const data = await Promise.all(
    tasksData.docs.map(async (t) => {
      const dataTask = t.data();

      const assigned = doc(db, 'employees', dataTask.assignedTo);
      const assignedData = await getDoc(assigned);

      const created = doc(db, 'employees', dataTask.createdBy);
      const createdData = await getDoc(created);

      return {
        id: t.id,
        ...dataTask,
        assignedTo: assignedData.exists()
          ? { id: assignedData.id, ...assignedData.data() }
          : null,
        createdBy: createdData.exists() ? createdData.data() : null,
      };
    }),
  );
  res.status(200).json({
    data: data,
  });
});

exports.getMessage = AsyncHandler(async (req, res, next) => {
  const messages = collection(db, 'messages');
  const queryData =
    req.body.type === 'employee'
      ? query(
          messages,
          where('userId', '==', req.params.userId),
          orderBy('updatedAt', 'desc'),
        )
      : query(
          messages,
          where('ownerId', '==', req.params.userId),
          orderBy('updatedAt', 'desc'),
        );
  const messagesData = await getDocs(queryData);

  const data = await Promise.all(
    messagesData.docs.map(async (t) => {
      const dataMessage = t.data();

      const user = doc(db, 'employees', dataMessage.userId);
      const userData = await getDoc(user);

      const owner = doc(db, 'employees', dataMessage.ownerId);
      const ownerData = await getDoc(owner);

      return {
        id: t.id,
        ...dataMessage,
        userId: userData.exists()
          ? { id: userData.id, ...userData.data() }
          : null,
        ownerId: ownerData.exists()
          ? { id: ownerData.id, ...ownerData.data() }
          : null,
      };
    }),
  );
  res.status(200).json({
    data: data,
  });
});

exports.updateMessage = AsyncHandler(async (req, res, next) => {
  const message = doc(db, 'messages', req.body.msgId);

  const newMessage = {
    userId: req.body.userId,
    text: req.body.text,
    createdAt: new Date(),
  };

  const messageData = await getDoc(message);
  if (!messageData.exists()) {
    return res.status(404).json({ message: 'Message not found' });
  }

  const data = messageData.data();

  let updatedInput = [];
  if (Array.isArray(data.input)) {
    updatedInput = [...data.input, newMessage];
  } else {
    updatedInput = [newMessage];
  }

  await updateDoc(message, {
    input: updatedInput,
    updatedAt: serverTimestamp(),
  });

  res.status(200).json({ success: true });
});

exports.changePassword = AsyncHandler(async (req, res, next) => {
  const user = doc(collection(db, 'employees'), req.params.userId);
  const userData = await getDoc(user);

  if (!userData.exists()) {
    return res.status(404).json({ success: false, message: 'User not found' });
  }
  const comparePw = await bcrypt.compare(
    req.body.password,
    userData.data().password,
  );

  if (!comparePw) {
    return res
      .status(400)
      .json({ success: false, message: 'Mật khẩu không chính xác' });
  }

  try {
    const hashPassword = await bcrypt.hash(req.body.newPassword, 12);
    await updateDoc(user, {
      password: hashPassword,
    });

    return res.status(200).json({
      success: true,
      message: 'Cập nhật thành công.',
    });
  } catch (error) {
    return next(new ErrorResponse('Đã xảy ra lỗi!!.', 500));
  }
});

exports.updateProfile = AsyncHandler(async (req, res, next) => {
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

  const updatedData = {
    name: req.body.name || employeeExist.data().name,
    gender: req.body.gender || employeeExist.data().gender,
    phone: req.body.phone || employeeExist.data().phone,
    email: req.body.email || employeeExist.data().email,
    dob: req.body.dob ? new Date(req.body.dob) : employeeExist.data().dob,
    isDeleted: false,
    updatedAt: serverTimestamp(),
  };

  await updateDoc(doc(db, 'employees', employeeId), updatedData);

  const newEmployeeSnap = await getDoc(doc(db, 'employees', employeeId));
  const newEmployeeData = { id: newEmployeeSnap.id, ...newEmployeeSnap.data() };
  const { password, ...dataReturn } = newEmployeeData;

  res.status(200).json({
    success: true,
    message: `Cập nhật nhân sự ${employeeId} thành công.`,
    data: dataReturn,
  });
});
