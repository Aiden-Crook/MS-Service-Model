import swaggerJSDoc from 'swagger-jsdoc';

const options: swaggerJSDoc.Options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'Quokka Forms API',
            version: '1.0.0',
            description: 'API documentation for the Quokka Forms builder application',
            contact: {
                name: 'API Support',
                url: 'https://aidencrook.com',
            },
        },
        servers: [
            {
                url: 'http://localhost:3001/api',
                description: 'Development server',
            },
            {
                url: 'https://api-forms.aidencrook.com/api',
                description: 'Production server',
            },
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
                    name: 'authToken',
                },
            },
        },
        security: [
            {
                bearerAuth: [],
                cookieAuth: [],
            },
        ],
    },
    apis: ['./src/routes/*.ts', './src/controllers/*.ts', './src/types/*.ts'],
};

export const swaggerSpec = swaggerJSDoc(options);
