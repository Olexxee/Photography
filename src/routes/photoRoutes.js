import express from 'express';
import Photo from '../models/Photo.js';
import { upload, cloudinary } from '../config/cloudinary.js';
import admin from "../middlewares/verifyAdmin.js";

const router = express.Router();

/**
 * @route   GET /api/photos
 * @desc    Fetch all gallery photos sorted by newest
 * @access  Public
 */
router.get('/', async (req, res) => {
  try {
    const photos = await Photo.find().sort({ createdAt: -1 });
    res.status(200).json(photos);
  } catch (err) {
    res.status(500).json({ message: `Server Error: ${err.message}` });
  }
});

/**
 * @route   POST /api/photos/upload
 * @desc    Upload image to Cloudinary and save metadata to DB
 * @access  Private (Admin)
 */
router.post('/upload', admin, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No image file provided' });
    }

    const { category, title } = req.body;

    const newPhoto = new Photo({
      url: req.file.path,
      public_id: req.file.filename,
      category,
      title
    });

    await newPhoto.save();
    res.status(201).json(newPhoto);
  } catch (err) {
    res.status(400).json({ message: `Upload failed: ${err.message}` });
  }
});

/**
 * @route   DELETE /api/photos/:id
 * @desc    Delete image from Cloudinary and DB
 * @access  Private (Admin)
 */
router.delete('/:id', admin, async (req, res) => {
  try {
    const { id } = req.params;
    const photo = await Photo.findById(id);

    if (!photo) {
      return res.status(404).json({ message: 'Photo not found' });
    }

    // Remove from Cloudinary storage
    await cloudinary.uploader.destroy(photo.public_id);
    
    // Remove from MongoDB
    await Photo.findByIdAndDelete(id);

    res.status(200).json({ message: 'Photo successfully deleted' });
  } catch (err) {
    res.status(500).json({ message: `Delete failed: ${err.message}` });
  }
});

/**
 * @route   POST /api/photos/upload-bulk
 * @desc    Upload multiple images (max 10)
 * @access  Private (Admin)
 */
router.post('/upload-bulk', admin, upload.array('images', 10), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: 'No images provided' });
    }

    const { category } = req.body;

    // Map through uploaded files to create database entries
    const photoEntries = req.files.map(file => ({
      url: file.path,
      public_id: file.filename,
      category: category || 'portraits',
    }));

    const savedPhotos = await Photo.insertMany(photoEntries);
    res.status(201).json(savedPhotos);
  } catch (err) {
    res.status(500).json({ message: `Bulk upload failed: ${err.message}` });
  }
});

/**
 * @route   POST /api/photos/delete-bulk
 * @desc    Delete multiple images by ID
 * @access  Private (Admin)
 */
router.post('/delete-bulk', admin, async (req, res) => {
  try {
    const { ids } = req.body; // Expecting an array of Mongo IDs

    if (!ids || !Array.isArray(ids)) {
      return res.status(400).json({ message: 'Invalid ID list' });
    }

    const photos = await Photo.find({ _id: { $in: ids } });
    
    // 1. Delete from Cloudinary
    const publicIds = photos.map(p => p.public_id);
    if (publicIds.length > 0) {
      await cloudinary.api.delete_resources(publicIds);
    }

    // 2. Delete from MongoDB
    await Photo.deleteMany({ _id: { $in: ids } });

    res.status(200).json({ message: `${ids.length} photos deleted successfully` });
  } catch (err) {
    res.status(500).json({ message: `Bulk delete failed: ${err.message}` });
  }
});

export default router;
