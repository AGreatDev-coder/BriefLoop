process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ||
  'postgresql://postgres:postgres@localhost:5432/briefloop_test?schema=public';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-key-at-least-32-chars';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-key-at-least-32-chars';
process.env.MEDIA_SIGNING_SECRET = 'test-media-signing-secret-32-chars!!';
process.env.STORAGE_DRIVER = 'local';
process.env.LOCAL_UPLOAD_DIR = './uploads_test';
process.env.ENABLE_DEV_DEMO_LOGIN = 'false';
