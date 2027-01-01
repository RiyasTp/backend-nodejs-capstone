const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const router = express.Router();
const connectToDatabase = require('../models/db');
const logger = require('../logger');

// Define the upload directory path
const directoryPath = 'public/images';

// Set up storage for uploaded files
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, directoryPath); // Specify the upload directory
  },
  filename: function (req, file, cb) {
    cb(null, file.originalname); // Use the original file name
  },
});

const upload = multer({ storage: storage });


router.get('/', async (req, res, next) => {
  logger.info('/ called');
  try {
    const db = await connectToDatabase();
    const collection = db.collection('secondChanceItems');
    const secondChanceItems = await collection.find({}).toArray();
    res.json(secondChanceItems);
  } catch (e) {
    logger.error(e, 'Failed to fetch secondChanceItems');
    next(e);
  }
});

router.post('/', upload.single('file'), async (req, res, next) => {
  try {
    const db = await connectToDatabase();
    const collection = db.collection('secondChanceItems');
    const secondChanceItem = req.body;
    const [lastItem] = await collection.find()
      .collation({ locale: 'en', numericOrdering: true })
      .sort({ id: -1 })
      .limit(1)
      .toArray();
    secondChanceItem.id = String(lastItem ? parseInt(lastItem.id) + 1 : 1);
    secondChanceItem.date_added = Math.floor(Date.now() / 1000);
    if (secondChanceItem.age_years) {
      secondChanceItem.age_years = parseFloat(secondChanceItem.age_years);
    }
    if (req.file) {
      secondChanceItem.image = `/images/${req.file.originalname}`;
    }
    await collection.insertOne(secondChanceItem);
    res.status(201).json(secondChanceItem);
  } catch (e) {
    next(e);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const db = await connectToDatabase();
    const collection = db.collection('secondChanceItems');
    const secondChanceItem = await collection.findOne({ id: req.params.id });
    if (!secondChanceItem) {
      return res.status(404).send('secondChanceItem not found');
    }
    res.json(secondChanceItem);
  } catch (e) {
    next(e);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const db = await connectToDatabase();
    const collection = db.collection('secondChanceItems');
    const id = req.params.id;
    const secondChanceItem = await collection.findOne({ id });
    if (!secondChanceItem) {
      logger.error('secondChanceItem not found');
      return res.status(404).json({ error: 'secondChanceItem not found' });
    }
    secondChanceItem.category = req.body.category;
    secondChanceItem.condition = req.body.condition;
    secondChanceItem.age_days = req.body.age_days;
    secondChanceItem.description = req.body.description;
    secondChanceItem.age_years = Number((secondChanceItem.age_days / 365).toFixed(1));
    secondChanceItem.updatedAt = new Date();
    const updatedItem = await collection.findOneAndUpdate(
      { id },
      { $set: secondChanceItem },
      { returnDocument: 'after' }
    );
    res.json({ uploaded: updatedItem ? 'success' : 'failed' });
  } catch (e) {
    next(e);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const db = await connectToDatabase();
    const collection = db.collection('secondChanceItems');
    const id = req.params.id;
    const secondChanceItem = await collection.findOne({ id });
    if (!secondChanceItem) {
      logger.error('secondChanceItem not found');
      return res.status(404).json({ error: 'secondChanceItem not found' });
    }
    await collection.deleteOne({ id });
    res.json({ deleted: 'success' });
  } catch (e) {
    next(e);
  }
});

module.exports = router;
