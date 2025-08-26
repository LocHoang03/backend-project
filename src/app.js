const express = require('express');
const app = express();
require('dotenv').config();
const cors = require('cors');

const { createServer } = require('http');
const { Server } = require('socket.io');
const httpServer = createServer(app);

const port = process.env.PORT || 4000;

const io = new Server(httpServer, {
  cors: {
    origin: '*',
  },
});

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: false, limit: '50mb' }));

const Router = require('./routes/index');
const { errorHandler } = require('./helper/errorHandler');
app.use('/', Router);

app.use(errorHandler);

io.on('connection', (socket) => {
  socket.on('joinRoom', (roomId) => {
    socket.join(roomId);
  });

  socket.on('leaveRoom', (roomId) => {
    socket.leave(roomId);
  });

  socket.on('chat', (data) => {
    socket.to(data.roomId).emit('receiveChat', data);
  });

  socket.on('disconnect', () => {});
});

httpServer.listen(port, () => {
  console.log('listening on port ' + port);
});
