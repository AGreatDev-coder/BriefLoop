import { Router } from 'express';
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js';
import { authRateLimiter } from '../../middleware/rateLimiter.js';
import { validate } from '../../middleware/validate.js';
import {
  DemoLoginSchema,
  LoginSchema,
  RefreshSchema,
  RegisterSchema,
  SwitchRoleSchema,
} from './auth.schema.js';
import {
  demoLoginController,
  listSessionsController,
  loginController,
  logoutAllController,
  logoutController,
  meController,
  refreshController,
  registerController,
  switchRoleController,
} from './auth.controller.js';

export const authRouter = Router();

authRouter.post('/register', authRateLimiter, validate({ body: RegisterSchema }), registerController);
authRouter.post('/login', authRateLimiter, validate({ body: LoginSchema }), loginController);
authRouter.post('/refresh', validate({ body: RefreshSchema }), refreshController);
authRouter.post('/logout', optionalAuthenticate, logoutController);
authRouter.post('/logout-all', authenticate, logoutAllController);
authRouter.get('/me', authenticate, meController);
authRouter.post('/switch-role', authenticate, validate({ body: SwitchRoleSchema }), switchRoleController);
authRouter.get('/sessions', authenticate, listSessionsController);
authRouter.post('/demo-login', authRateLimiter, validate({ body: DemoLoginSchema }), demoLoginController);
