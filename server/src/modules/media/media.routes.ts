import multer from 'multer';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { MediaScope } from '@prisma/client';
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js';
import { BadRequestError, ForbiddenError, UnauthorizedError } from '../../utils/ApiError.js';
import { verifyMediaAccessToken } from '../../utils/crypto.js';
import { sendSuccess } from '../../utils/response.js';
import { getAuthorizedProject } from '../../services/projectService.js';
import {
  canUserAccessMedia,
  deleteMediaAsset,
  getSignedMediaUrlForUser,
  readLocalMediaBuffer,
  storeMediaFile,
} from '../../services/uploadService.js';

export const mediaRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 30 * 1024 * 1024 },
});

mediaRouter.post(
  '/upload',
  authenticate,
  upload.single('file'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      if (!req.file) throw new BadRequestError('No file provided.');

      const scopeRaw = String(req.body?.scope || 'PROJECT_ATTACHMENT').toUpperCase();
      const validScopes: MediaScope[] = [
        'PROFILE_AVATAR',
        'PORTFOLIO',
        'PROJECT_ATTACHMENT',
        'DAILY_UPDATE',
      ];
      if (!validScopes.includes(scopeRaw as MediaScope)) {
        throw new BadRequestError('Invalid media scope.');
      }
      const scope = scopeRaw as MediaScope;
      const projectId = typeof req.body?.projectId === 'string' ? req.body.projectId : undefined;

      if ((scope === 'PROJECT_ATTACHMENT' || scope === 'DAILY_UPDATE') && projectId) {
        await getAuthorizedProject(projectId, req.user.id);
      }

      const asset = await storeMediaFile({
        file: req.file,
        uploaderId: req.user.id,
        scope,
        projectId,
      });

      const baseUrl = `${req.protocol}://${req.get('host')}`;
      const url = await getSignedMediaUrlForUser(asset.id, req.user.id, baseUrl);

      sendSuccess(
        res,
        {
          id: asset.id,
          scope: asset.scope,
          mime_type: asset.mimeType,
          media_type: asset.mediaType,
          size_bytes: asset.sizeBytes,
          url,
          created_at: asset.createdAt.toISOString(),
        },
        201
      );
    } catch (err) {
      next(err);
    }
  }
);

mediaRouter.get(
  '/:mediaId/url',
  optionalAuthenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const baseUrl = `${req.protocol}://${req.get('host')}`;
      const mediaId = String(req.params.mediaId);
      const url = await getSignedMediaUrlForUser(mediaId, req.user?.id, baseUrl);
      sendSuccess(res, { id: mediaId, url });
    } catch (err) {
      next(err);
    }
  }
);

mediaRouter.get(
  '/:mediaId/file',
  optionalAuthenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const mediaId = String(req.params.mediaId);
      const token = typeof req.query.token === 'string' ? req.query.token : '';
      const hasValidSignedToken = token ? verifyMediaAccessToken(mediaId, token) : false;

      const { asset, allowed } = await canUserAccessMedia(mediaId, req.user?.id);
      if (!allowed && !hasValidSignedToken) {
        throw new ForbiddenError('You do not have access to this media file.');
      }

      const buf = await readLocalMediaBuffer(asset.storageKey);
      res.setHeader('Content-Type', asset.mimeType);
      res.setHeader('Content-Length', buf.length);
      res.setHeader('Cache-Control', asset.isPublic ? 'public, max-age=3600' : 'private, max-age=300');
      res.send(buf);
    } catch (err) {
      next(err);
    }
  }
);

mediaRouter.delete(
  '/:mediaId',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      await deleteMediaAsset(String(req.params.mediaId), req.user.id);
      sendSuccess(res, { deleted: true });
    } catch (err) {
      next(err);
    }
  }
);
