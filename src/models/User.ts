import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
  nom: string;
  prenom: string;
  email: string;
  motDePasse: string;
  role: 'etudiant' | 'responsable' | 'admin';
  association?: mongoose.Types.ObjectId | null;
  actif: boolean;
  photoProfil: string;
  resetPasswordToken?: string | null;
  resetPasswordExpires?: Date | null;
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
    photoProfil: {
      type: String,
      default: '',
    },
    resetPasswordToken: {
      type: String,
      default: null,
    },
    resetPasswordExpires: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

userSchema.pre('save', function (next) {
  if (this.role === 'responsable' && !this.association) {
    next(new Error('Un responsable doit être rattaché à une association.'));
    return;
  }
  if (this.role !== 'responsable') {
    this.association = null;
  }
  next();
});

export const User = mongoose.model<IUser>('User', userSchema);
