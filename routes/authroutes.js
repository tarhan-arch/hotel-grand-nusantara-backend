const express = require('express');
const router = express.Router();
const authController = require('../controllers/authcontroller.js');

// Endpoint Register & login
router.post('/register', authController.register);
router.post('/login', authController.login);

// GET ALL & GET by ID 
router.get('/users', authController.getAllUsers);
router.get('/users/:id', authController.getUserById);

router.put('/users/:id', authController.updateUser);
router.delete('/users/:id', authController.deleteUser)

module.exports = router;