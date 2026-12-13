import mongoose, { Schema, Document } from 'mongoose';

export interface IAssociation extends Document {
  nom: string;
  description: string;
  contact: string;
  logo: string;
  statut: 'active' | 'inactive';
}

const associationSchema = new Schema<IAssociation>(
  {
    nom: { type: String, required: true, unique: true, trim: true },
    description: { type: String, required: true },
    contact: { type: String, required: true, trim: true },
    logo: { type: String, default: '' },
    statut: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
    },
  },
  { timestamps: true }
);

export const Association = mongoose.model<IAssociation>('Association', associationSchema);
