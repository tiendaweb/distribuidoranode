import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const config = {
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/distribuidora',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-in-production',
  apiPort: parseInt(process.env.API_PORT || '4000', 10),
  uploadDir: path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, '../../uploads/images')),
  sessionCookieName: process.env.SESSION_COOKIE_NAME || 'dist_session',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
};
