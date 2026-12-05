export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'BriefLoop Production API',
    version: '1.0.0',
    description:
      'Production REST API for BriefLoop — Two-sided project management, Brief Extraction, Fair Builder Discovery, and Server-Authoritative Elo Build Rating platform.',
  },
  servers: [
    { url: '/api/v1', description: 'API v1 Base' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'briefloop_access',
      },
    },
  },
  paths: {
    '/health': {
      get: {
        summary: 'API Health Check',
        tags: ['System'],
        responses: { '200': { description: 'Healthy' } },
      },
    },
    '/auth/register': {
      post: {
        summary: 'Register Builder, Client, or Multi-Role Account',
        tags: ['Auth'],
        responses: { '201': { description: 'Registered & session cookies set' } },
      },
    },
    '/auth/login': {
      post: {
        summary: 'Login with Email, Password, and Active Role',
        tags: ['Auth'],
        responses: { '200': { description: 'Authenticated' } },
      },
    },
    '/auth/refresh': {
      post: {
        summary: 'Rotate Refresh Token & Refresh Access Session',
        tags: ['Auth'],
        responses: { '200': { description: 'Session rotated' } },
      },
    },
    '/auth/logout': {
      post: {
        summary: 'Revoke Current Refresh Session & Clear Cookies',
        tags: ['Auth'],
        responses: { '200': { description: 'Logged out' } },
      },
    },
    '/auth/me': {
      get: {
        summary: 'Get Current Authenticated Session',
        tags: ['Auth'],
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: { '200': { description: 'Session info' } },
      },
    },
    '/auth/switch-role': {
      post: {
        summary: 'Switch Active Role (Builder <-> Client) on Multi-Role Account',
        tags: ['Auth'],
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: { '200': { description: 'Active role switched' } },
      },
    },
    '/builders/me': {
      get: { summary: 'Get My Builder Profile', tags: ['Builders'], responses: { '200': { description: 'Builder profile' } } },
      put: { summary: 'Update My Builder Profile', tags: ['Builders'], responses: { '200': { description: 'Updated' } } },
    },
    '/builders/{builderId}': {
      get: { summary: 'Get Public Builder Profile', tags: ['Builders'], responses: { '200': { description: 'Public builder profile' } } },
    },
    '/builders/{builderId}/ratings': {
      get: { summary: 'Get Public Builder Rating Summary & Audit Trail', tags: ['Ratings'], responses: { '200': { description: 'Ratings' } } },
    },
    '/clients/me': {
      get: { summary: 'Get My Client Profile', tags: ['Clients'], responses: { '200': { description: 'Client profile' } } },
      put: { summary: 'Update My Client Profile', tags: ['Clients'], responses: { '200': { description: 'Updated' } } },
    },
    '/clients/me/saved-builders': {
      get: { summary: 'List Saved Builders', tags: ['Clients'], responses: { '200': { description: 'Saved list' } } },
    },
    '/clients/me/compare-builders': {
      post: { summary: 'Compare Selected Builders Side-by-Side', tags: ['Clients'], responses: { '200': { description: 'Comparison data' } } },
    },
    '/discovery/builders': {
      get: {
        summary: 'Fair Skill-First Builder Discovery Search & Filtering',
        tags: ['Discovery'],
        responses: { '200': { description: 'Paginated discovery results & spotlights' } },
      },
    },
    '/project-requests': {
      post: { summary: 'Submit Project Request to Builder', tags: ['Project Requests'], responses: { '201': { description: 'Created' } } },
    },
    '/project-requests/sent': {
      get: { summary: 'List Client Sent Requests', tags: ['Project Requests'], responses: { '200': { description: 'Sent requests' } } },
    },
    '/project-requests/received': {
      get: { summary: 'List Builder Received Requests', tags: ['Project Requests'], responses: { '200': { description: 'Received requests' } } },
    },
    '/project-requests/{requestId}/accept': {
      post: { summary: 'Accept Request & Create Linked Project Transactionally', tags: ['Project Requests'], responses: { '200': { description: 'Accepted' } } },
    },
    '/projects': {
      get: { summary: 'List Authorized Projects for Active Role', tags: ['Projects'], responses: { '200': { description: 'Projects' } } },
      post: { summary: 'Create Project & Extract Brief', tags: ['Projects'], responses: { '201': { description: 'Created bundle' } } },
    },
    '/projects/{projectId}/complete': {
      post: { summary: 'Complete Project & Trigger Server-Side Elo Rating Update', tags: ['Projects'], responses: { '200': { description: 'Completed' } } },
    },
    '/ratings/me': {
      get: { summary: 'Get Authenticated Builder Build Rating Summary', tags: ['Ratings'], responses: { '200': { description: 'Build Score summary' } } },
    },
    '/builder/dashboard': {
      get: { summary: 'Aggregated Builder Dashboard', tags: ['Dashboards'], responses: { '200': { description: 'Builder dashboard summary' } } },
    },
    '/client/dashboard': {
      get: { summary: 'Aggregated Client Dashboard', tags: ['Dashboards'], responses: { '200': { description: 'Client dashboard summary' } } },
    },
    '/notifications': {
      get: { summary: 'List Notifications', tags: ['Notifications'], responses: { '200': { description: 'Notifications' } } },
    },
    '/notifications/events': {
      get: { summary: 'Authenticated SSE Stream for Real-Time Updates & Notifications', tags: ['Notifications'], responses: { '200': { description: 'Event stream' } } },
    },
    '/media/upload': {
      post: { summary: 'Upload Validated Media Asset (S3 or Local Signed)', tags: ['Media'], responses: { '201': { description: 'Uploaded asset' } } },
    },
  },
};
