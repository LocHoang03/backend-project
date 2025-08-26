// Import the functions you need from the SDKs you need
const { initializeApp } = require('firebase/app');

const firebaseConfig = {
  apiKey: 'AIzaSyAFuMT5Sx_GgccjTh7KSH8iJ0WdGewzIQo',
  authDomain: 'employee-8dbeb.firebaseapp.com',
  projectId: 'employee-8dbeb',
  storageBucket: 'employee-8dbeb.firebasestorage.app',
  messagingSenderId: '987953159302',
  appId: '1:987953159302:web:3c29b1b89b51354f460507',
  measurementId: 'G-27P9RX80Y8',
};

const app = initializeApp(firebaseConfig);

module.exports = { app };
