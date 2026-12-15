import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
  nom: string;
  prenom: string;
  email: string;
  motDePasse: string;
  role: 'etudiant' | 'responsable' | 'admin';
  association?: mongoose.Types.ObjectId | null;
  actif: boolean;
}

const userSchema = new Schema<IUser>(
  {
    nom: { type: String, required: true, trim: true },
    prenom: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    motDePasse: { type: String, required: true },
    role: {
      type: String,
      enum: ['etudiant', 'responsable', 'admin'],
      default: 'etudiant',
    },
    association: {
      type: Schema.Types.ObjectId,
      ref: 'Association',
      default: null,
    },
    actif: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export const User = mongoose.model<IUser>('User', userSchema);
