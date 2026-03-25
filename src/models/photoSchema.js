import mongoose from 'mongoose';

const PhotoSchema = new mongoose.Schema({
  url: { type: String, required: true },
  public_id: { type: String, required: true }, // For Cloudinary deletion
  category: { 
    type: String, 
    enum: ['portraits', 'editorial', 'lifestyle', 'wedding', 'travel'], 
    required: true 
  },
  title: { type: String },
  createdAt: { type: Date, default: Date.now }
});

export default mongoose.model('Photo', PhotoSchema);
