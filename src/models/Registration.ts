import mongoose, { Schema, Document } from 'mongoose';

export interface IRegistration extends Document {
  utilisateur: mongoose.Types.ObjectId;
  evenement: mongoose.Types.ObjectId;
  dateInscription: Date;
  statut: 'confirmee' | 'annulee';
}

const registrationSchema = new Schema<IRegistration>({
  utilisateur: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  evenement: {
    type: Schema.Types.ObjectId,
    ref: 'Event',
    required: true,
  },
  dateInscription: {
    type: Date,
    default: Date.now,
  },
  statut: {
    type: String,
    enum: ['confirmee', 'annulee'],
    default: 'confirmee',
  },
});

// Empêche une double inscription d'un même utilisateur à un même événement
registrationSchema.index({ utilisateur: 1, evenement: 1 }, { unique: true });

export const Registration = mongoose.model<IRegistration>('Registration', registrationSchema);
