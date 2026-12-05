import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { MediaScope } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../config/database.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../utils/ApiError.js';
import { signMediaAccessToken } from '../utils/crypto.js';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 30 * 1024 * 1024;
const MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024;

const ALLOWED_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);

const ALLOWED_VIDEO_MIMES = new Set(['video/mp4', 'video/webm', 'video/quicktime']);

const ALLOWED_ATTACHMENT_MIMES = new Set([
  ...ALLOWED_IMAGE_MIMES,
  ...ALLOWED_VIDEO_MIMES,
  'application/pdf',
  'text/plain',
]);

const ALLOWED_EXT_BY_MIME: Record<string, string[]> = {
  'image/png': ['.png'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/jpg': ['.jpg', '.jpeg'],
  'image/webp': ['.webp'],
  'image/gif': ['.gif'],
  'video/mp4': ['.mp4'],
  'video/webm': ['.webm'],
  'video/quicktime': ['.mov'],
  'application/pdf': ['.pdf'],
  'text/plain': ['.txt'],
};

let s3Client: S3Client | null = null;
function getS3Client(): S3Client {
  if (!s3Client) {
    s3Client = new S3Client({
      region: env.S3_REGION,
      ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT } : {}),
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY_ID,
        secretAccessKey: env.S3_SECRET_ACCESS_KEY,
      },
    });
  }
  return s3Client;
}

export function validateUploadedFile(
  file: Express.Multer.File,
  scope: MediaScope
): { mediaType: 'image' | 'video' | 'file'; ext: string } {
  const mime = (file.mimetype || '').toLowerCase();
  const ext = path.extname(file.originalname || '').toLowerCase();

  if (scope === 'DAILY_UPDATE') {
    const isImage = ALLOWED_IMAGE_MIMES.has(mime);
    const isVideo = ALLOWED_VIDEO_MIMES.has(mime);
    if (!isImage && !isVideo) {
      throw new BadRequestError('Only image (PNG/JPG/WebP/GIF) or video (MP4/WebM) files are allowed.');
    }
    if (isImage && file.size > MAX_IMAGE_BYTES) {
      throw new BadRequestError('Image exceeds the 5 MB limit.');
    }
    if (isVideo && file.size > MAX_VIDEO_BYTES) {
      throw new BadRequestError('Video exceeds the 30 MB limit.');
    }
    const validExts = ALLOWED_EXT_BY_MIME[mime] || [];
    if (ext && !validExts.includes(ext)) {
      throw new BadRequestError('File extension does not match MIME type.');
    }
    return {
      mediaType: isImage ? 'image' : 'video',
      ext: ext || validExts[0] || '.bin',
    };
  }

  if (scope === 'PROFILE_AVATAR' || scope === 'PORTFOLIO') {
    if (!ALLOWED_IMAGE_MIMES.has(mime)) {
      throw new BadRequestError('Only PNG, JPG, WebP, or GIF images are allowed.');
    }
    if (file.size > MAX_IMAGE_BYTES) {
      throw new BadRequestError('Image exceeds the 5 MB limit.');
    }
    const validExts = ALLOWED_EXT_BY_MIME[mime] || [];
    if (ext && !validExts.includes(ext)) {
      throw new BadRequestError('File extension does not match MIME type.');
    }
    return { mediaType: 'image', ext: ext || validExts[0] || '.png' };
  }

  // PROJECT_ATTACHMENT
  if (!ALLOWED_ATTACHMENT_MIMES.has(mime)) {
    throw new BadRequestError('Unsupported attachment file type.');
  }
  if (file.size > MAX_ATTACHMENT_BYTES) {
    throw new BadRequestError('Attachment exceeds the 15 MB limit.');
  }
  const validExts = ALLOWED_EXT_BY_MIME[mime] || [];
  if (ext && !validExts.includes(ext)) {
    throw new BadRequestError('File extension does not match MIME type.');
  }
  const mediaType = ALLOWED_IMAGE_MIMES.has(mime)
    ? 'image'
    : ALLOWED_VIDEO_MIMES.has(mime)
      ? 'video'
      : 'file';
  return { mediaType, ext: ext || validExts[0] || '.bin' };
}

export async function storeMediaFile(params: {
  file: Express.Multer.File;
  uploaderId: string;
  scope: MediaScope;
  projectId?: string;
  isPublic?: boolean;
}) {
  const { mediaType, ext } = validateUploadedFile(params.file, params.scope);
  const storageKey = `${params.scope.toLowerCase()}/${crypto.randomUUID()}${ext}`;

  if (env.STORAGE_DRIVER === 's3') {
    await getS3Client().send(
      new PutObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: storageKey,
        Body: params.file.buffer,
        ContentType: params.file.mimetype,
      })
    );
  } else {
    const uploadRoot = path.resolve(env.LOCAL_UPLOAD_DIR);
    const fullPath = path.join(uploadRoot, storageKey);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, params.file.buffer);
  }

  const asset = await prisma.mediaAsset.create({
    data: {
      uploaderId: params.uploaderId,
      projectId: params.projectId || null,
      scope: params.scope,
      storageKey,
      originalName: path.basename(params.file.originalname || `upload${ext}`).slice(0, 180),
      mimeType: params.file.mimetype,
      sizeBytes: params.file.size,
      mediaType,
      isPublic: params.isPublic ?? (params.scope === 'PROFILE_AVATAR' || params.scope === 'PORTFOLIO'),
    },
  });

  return asset;
}

export async function canUserAccessMedia(
  mediaId: string,
  userId?: string
): Promise<{
  asset: NonNullable<Awaited<ReturnType<typeof prisma.mediaAsset.findUnique>>>;
  allowed: boolean;
}> {
  const asset = await prisma.mediaAsset.findUnique({ where: { id: mediaId } });
  if (!asset) {
    throw new NotFoundError('Media asset not found.');
  }

  if (asset.isPublic) return { asset, allowed: true };
  if (!userId) return { asset, allowed: false };
  if (asset.uploaderId === userId) return { asset, allowed: true };

  if (asset.projectId) {
    const project = await prisma.project.findUnique({
      where: { id: asset.projectId },
      select: { builderId: true, clientId: true },
    });
    if (project && (project.builderId === userId || project.clientId === userId)) {
      return { asset, allowed: true };
    }
    const member = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId: asset.projectId, userId } },
    });
    if (member && member.status === 'JOINED') {
      return { asset, allowed: true };
    }
  }

  return { asset, allowed: false };
}

export async function getSignedMediaUrlForUser(
  mediaId: string,
  userId: string | undefined,
  baseUrl: string
): Promise<string> {
  const { asset, allowed } = await canUserAccessMedia(mediaId, userId);
  if (!allowed) {
    throw new ForbiddenError('You do not have access to this media file.');
  }

  if (env.STORAGE_DRIVER === 's3') {
    const command = new GetObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: asset.storageKey,
    });
    return getSignedUrl(getS3Client(), command, { expiresIn: 3600 });
  }

  const token = signMediaAccessToken(asset.id, 3600);
  return `${baseUrl}/api/v1/media/${asset.id}/file?token=${encodeURIComponent(token)}`;
}

export async function readLocalMediaBuffer(storageKey: string): Promise<Buffer> {
  const uploadRoot = path.resolve(env.LOCAL_UPLOAD_DIR);
  const fullPath = path.resolve(uploadRoot, storageKey);
  if (!fullPath.startsWith(uploadRoot + path.sep)) {
    throw new ForbiddenError('Invalid storage path.');
  }
  return fs.readFile(fullPath);
}

export async function deleteMediaAsset(mediaId: string, userId: string): Promise<void> {
  const asset = await prisma.mediaAsset.findUnique({ where: { id: mediaId } });
  if (!asset) throw new NotFoundError('Media asset not found.');
  if (asset.uploaderId !== userId) {
    throw new ForbiddenError('Only the uploader can delete this media asset.');
  }

  if (env.STORAGE_DRIVER === 's3') {
    await getS3Client().send(
      new DeleteObjectCommand({
        Bucket: env.S3_BUCKET,
        Key: asset.storageKey,
      })
    );
  } else {
    const uploadRoot = path.resolve(env.LOCAL_UPLOAD_DIR);
    const fullPath = path.resolve(uploadRoot, asset.storageKey);
    if (fullPath.startsWith(uploadRoot + path.sep)) {
      await fs.unlink(fullPath).catch(() => undefined);
    }
  }

  await prisma.mediaAsset.delete({ where: { id: mediaId } });
}
