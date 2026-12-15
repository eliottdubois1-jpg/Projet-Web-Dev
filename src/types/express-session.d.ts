import 'express-session';

declare module 'express-session' {
  interface SessionData {
    user?: {
      id: string;
      nom: string;
      prenom: string;
      email: string;
      role: 'etudiant' | 'responsable' | 'admin';
      association?: string | null;
      photoProfil?: string;
    };
  }
}
