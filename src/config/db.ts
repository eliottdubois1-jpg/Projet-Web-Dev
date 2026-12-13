import mongoose from 'mongoose';

export const connectDB = async (): Promise<void> => {
  try {
    const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/event';
    await mongoose.connect(uri);
    console.log('Connecté à MongoDB :', uri);
  } catch (error) {
    console.error('Erreur de connexion MongoDB :', error);
    process.exit(1);
  }
};
