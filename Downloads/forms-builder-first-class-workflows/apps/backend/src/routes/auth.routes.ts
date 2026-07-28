import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { ssoController } from '../controllers/sso.controller';
import { authenticateToken } from '../middleware/auth.middleware';
import { loginRateLimiter } from '../middleware/rate-limit.middleware';

const router = Router();
const authController = new AuthController();

// Public routes
router.post('/register', authController.register);
/**
 * @openapi
 * /auth/login:
 *   post:
 *     summary: Login to the application
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *               password:
 *                 type: string
 *     responses:
 *       200:
 *         description: Login successful
 *       401:
 *         description: Invalid credentials
 */
router.post('/login', loginRateLimiter, authController.login);
router.post('/logout', authController.logout);
router.post('/forgot-password', loginRateLimiter, authController.requestPasswordReset);
router.post('/reset-password', authController.resetPassword);

// SSO Routes
router.get('/sso/login', ssoController.login);
router.get('/sso/callback', ssoController.callback);

// Protected routes
router.post('/impersonate', authenticateToken, authController.impersonate);
router.get('/profile', authenticateToken, authController.getProfile);
router.put('/profile', authenticateToken, authController.updateProfile);

export { router as authRoutes };
