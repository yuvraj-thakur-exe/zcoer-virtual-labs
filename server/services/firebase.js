/**
 * Phase 4: Firebase Admin Auth & Firestore Service
 * Connects cleanly when FIREBASE_PROJECT_ID + service account credentials exist;
 * operates in safe local-session fallback mode when credentials are unset.
 */
const admin = require('firebase-admin');
const config = require('../config');

class FirebaseService {
  constructor() {
    this.mode = 'local-session-fallback';
    this.app = null;
    this.firestore = null;
    this.lastError = null;

    if (config.firebase.projectId && config.firebase.clientEmail && config.firebase.privateKey) {
      try {
        this.app = admin.apps.length
          ? admin.app()
          : admin.initializeApp({
              credential: admin.credential.cert({
                projectId: config.firebase.projectId,
                clientEmail: config.firebase.clientEmail,
                privateKey: config.firebase.privateKey
              })
            });
        this.firestore = this.app.firestore();
        this.mode = 'firebase-admin-connected';
      } catch (err) {
        this.lastError = err.message;
        this.mode = 'local-session-fallback';
      }
    }
  }

  async verifyBearerToken(authHeader) {
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    const token = authHeader.slice(7).trim();
    if (!token || !this.app) return null;
    try {
      const decoded = await this.app.auth().verifyIdToken(token);
      return { uid: decoded.uid, email: decoded.email || null, name: decoded.name || null };
    } catch (err) {
      this.lastError = err.message;
      return null;
    }
  }

  async mirrorObservation(entry) {
    if (!this.firestore) return { synced: false, reason: 'firebase-not-configured' };
    try {
      const ref = await this.firestore.collection('observations').add({
        expId: entry.exp_id,
        owner_uid: entry.owner_uid || 'anonymous',
        studentName: entry.student_name || '',
        prn: entry.prn || '',
        payload: entry.payload || {},
        createdAt: admin.firestore.FieldValue.serverTimestamp()
      });
      return { synced: true, docId: ref.id };
    } catch (err) {
      this.lastError = err.message;
      return { synced: false, reason: err.message };
    }
  }

  getPublicWebConfig() {
    const wc = config.firebase.webConfig;
    const ready = Boolean(wc.apiKey && wc.projectId);
    return {
      configured: ready,
      config: ready ? wc : null
    };
  }

  getStatus() {
    return {
      adminConfigured: Boolean(config.firebase.projectId && config.firebase.clientEmail && config.firebase.privateKey),
      webConfigured: Boolean(config.firebase.webConfig.apiKey && config.firebase.webConfig.projectId),
      mode: this.mode,
      projectId: config.firebase.projectId || null,
      hostingFile: 'firebase.json',
      rulesFile: 'firestore.rules',
      lastError: this.lastError
    };
  }
}

module.exports = new FirebaseService();
