import mongoose, { Schema, Document } from 'mongoose';

export interface IEvent extends Document {
  titre: string;
  description: string;
  date: Date;
  lieu: string;
  capacite: number;
  categorie: string;
  association: mongoose.Types.ObjectId;
  creePar?: mongoose.Types.ObjectId | null;
  publie: boolean;
  images: string[];
}

const eventSchema = new Schema<IEvent>(
  {
    titre: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    date: { type: Date, required: true },
    lieu: { type: String, required: true, trim: true },
    capacite: { type: Number, required: true, min: 1 },
    categorie: { type: String, required: true, trim: true },
    association: {
      type: Schema.Types.ObjectId,
      ref: 'Association',
      required: true,
    },
    creePar: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    publie: { type: Boolean, default: true },
    images: { type: [String], default: [] },
  },
  { timestamps: true }
);

export const Event = mongoose.model<IEvent>('Event', eventSchema);
