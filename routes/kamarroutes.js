// // routes/kamarroutes.js
// const express = require('express');
// const router = express.Router();
// const kamarController = require('../controllers/kamarcontroller');

// // Endpoint POST
// router.post('/', kamarController.createKamar);

// module.exports = router;

//CODE BARU ROUTES FULL CRUD 

const express = require('express');
const router = express.Router();
const { 
    createKamar, 
    getAllKamar, 
    getKamarById, 
    updateKamar, 
    deleteKamar 
} = require('../controllers/kamarcontroller');

router.post('/', createKamar);
router.get('/', getAllKamar);
router.get('/:id', getKamarById);
router.put('/:id', updateKamar);
router.delete('/:id', deleteKamar);

module.exports = router;

