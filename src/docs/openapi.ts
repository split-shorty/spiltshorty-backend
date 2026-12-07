import swaggerJSDoc from 'swagger-jsdoc';

const options: swaggerJSDoc.Options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'Split Shorty API',
      version: '1.0.0',
      description:
        'REST API for the Split Shorty Soroban event indexer. ' +
        'Exposes split pools, streams, activity ledger, and CSV/JSON payout exports.',
      license: { name: 'MIT' },
    },
    servers: [
      { url: 'http://localhost:3001', description: 'Local development' },
      { url: 'https://api.splitshorty.xyz', description: 'Production' },
    ],
    tags: [
      { name: 'Health',    description: 'Service liveness' },
      { name: 'Splits',    description: 'Split pool queries' },
      { name: 'Streams',   description: 'Stream queries' },
      { name: 'Activity',  description: 'Unified event ledger' },
      { name: 'Reports',   description: 'Payout CSV / JSON export' },
    ],
    components: {
      schemas: {
        SplitRecipient: {
          type: 'object',
          properties: {
            id:      { type: 'string' },
            splitId: { type: 'string' },
            address: { type: 'string', example: 'GABC...' },
            bps:     { type: 'integer', example: 5000 },
          },
        },
        Split: {
          type: 'object',
          properties: {
            id:           { type: 'string', example: '1' },
            adminAddress: { type: 'string', example: 'GABC...' },
            createdAt:    { type: 'string', format: 'date-time' },
            recipients:   { type: 'array', items: { $ref: '#/components/schemas/SplitRecipient' } },
          },
        },
        Stream: {
          type: 'object',
          properties: {
            id:               { type: 'string', example: '1' },
            senderAddress:    { type: 'string' },
            recipientAddress: { type: 'string' },
            tokenAddress:     { type: 'string' },
            totalAmount:      { type: 'string', example: '1000000' },
            startTime:        { type: 'string', example: '0' },
            cliffTime:        { type: 'string', example: '0' },
            endTime:          { type: 'string', example: '1000' },
            isEnded:          { type: 'boolean' },
            createdAt:        { type: 'string', format: 'date-time' },
          },
        },
        LedgerEvent: {
          type: 'object',
          properties: {
            id:         { type: 'string' },
            eventType:  { type: 'string', example: 'SplitDeposited' },
            ledger:     { type: 'integer' },
            timestamp:  { type: 'string', example: '1700000000' },
            txHash:     { type: 'string' },
            contractId: { type: 'string' },
            splitId:    { type: 'string', nullable: true },
            streamId:   { type: 'string', nullable: true },
            payload:    { type: 'object' },
          },
        },
        Pagination: {
          type: 'object',
          properties: {
            page:  { type: 'integer' },
            limit: { type: 'integer' },
            total: { type: 'integer' },
            pages: { type: 'integer' },
          },
        },
        Error: {
          type: 'object',
          properties: {
            error:   { type: 'string' },
            details: { type: 'object' },
          },
        },
      },
    },
    paths: {
      '/api/health': {
        get: {
          tags: ['Health'],
          summary: 'Service liveness check',
          responses: {
            '200': {
              description: 'Service and DB status',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      status: { type: 'string', example: 'ok' },
                      db:     { type: 'string', example: 'ok' },
                      ts:     { type: 'string', format: 'date-time' },
                    },
                  },
                },
              },
            },
          },
        },
      },
      '/api/splits/{address}': {
        get: {
          tags: ['Splits'],
          summary: 'Get splits for an address (admin or recipient)',
          parameters: [
            { in: 'path', name: 'address', required: true, schema: { type: 'string' } },
          ],
          responses: {
            '200': {
              description: 'List of splits',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: { splits: { type: 'array', items: { $ref: '#/components/schemas/Split' } } },
                  },
                },
              },
            },
            '400': { description: 'Invalid address', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          },
        },
      },
      '/api/streams/{address}': {
        get: {
          tags: ['Streams'],
          summary: 'Get streams for an address (outgoing and incoming)',
          parameters: [
            { in: 'path', name: 'address', required: true, schema: { type: 'string' } },
          ],
          responses: {
            '200': {
              description: 'Outgoing and incoming streams',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      outgoing: { type: 'array', items: { $ref: '#/components/schemas/Stream' } },
                      incoming: { type: 'array', items: { $ref: '#/components/schemas/Stream' } },
                    },
                  },
                },
              },
            },
            '400': { description: 'Invalid address', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          },
        },
      },
      '/api/activity/{address}': {
        get: {
          tags: ['Activity'],
          summary: 'Get paginated ledger events for an address',
          parameters: [
            { in: 'path', name: 'address', required: true, schema: { type: 'string' } },
            { in: 'query', name: 'page',   schema: { type: 'integer', default: 1 } },
            { in: 'query', name: 'limit',  schema: { type: 'integer', default: 50, maximum: 200 } },
          ],
          responses: {
            '200': {
              description: 'Events with pagination metadata',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      events:     { type: 'array', items: { $ref: '#/components/schemas/LedgerEvent' } },
                      pagination: { $ref: '#/components/schemas/Pagination' },
                    },
                  },
                },
              },
            },
            '400': { description: 'Invalid parameters', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          },
        },
      },
      '/api/reports/{address}/export': {
        get: {
          tags: ['Reports'],
          summary: 'Download payout & accounting statement as CSV or JSON',
          parameters: [
            { in: 'path', name: 'address', required: true, schema: { type: 'string' } },
            {
              in: 'query', name: 'format', schema: { type: 'string', enum: ['csv', 'json'], default: 'json' },
            },
          ],
          responses: {
            '200': {
              description: 'Statement file download',
              content: {
                'text/csv':         { schema: { type: 'string', format: 'binary' } },
                'application/json': { schema: { type: 'object' } },
              },
            },
            '400': { description: 'Invalid parameters', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
          },
        },
      },
    },
  },
  apis: [],
};

export const openApiSpec = swaggerJSDoc(options);
