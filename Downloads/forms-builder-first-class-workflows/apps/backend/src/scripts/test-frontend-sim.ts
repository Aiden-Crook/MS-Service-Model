
import axios from 'axios';
import { PrismaClient } from '@prisma/client';
import { logger } from '../utils/logger';

const prisma = new PrismaClient();
const API_URL = 'http://192.168.68.100:3001/api';

async function main() {
  try {
    logger.info('Starting Frontend Simulation...');

    // 1. Create a user directly in DB to ensure we know credentials
    const email = `sim-${Date.now()}@example.com`;
    const password = 'password123';
    
    // We need to use the auth service or just create user and generate token?
    // Easier to just use the register endpoint if available, or create user and login.
    
    // Let's use the API to register
    logger.info('Registering user...');
    try {
        await axios.post(`${API_URL}/auth/register`, {
            email,
            password,
            name: 'Sim User'
        });
    } catch (e) {
        // If register fails, maybe user exists?
        logger.info('Register failed (maybe exists?), trying login');
    }

    // 2. Login to get token
    // But first promote user to admin to allow form creation
    await prisma.user.update({
        where: { email },
        data: { role: 'admin' }
    });

    logger.info('Logging in...');
    const loginRes = await axios.post(`${API_URL}/auth/login`, {
        email,
        password
    });
    const token = loginRes.data.data.token;
    logger.info('Got token:', { hasToken: token ? 'Yes' : 'No' });

    if (!token) throw new Error('No token');

    const headers = { Authorization: `Bearer ${token}` };

    // 3. Create Form
    logger.info('Creating form...');
    const createRes = await axios.post(`${API_URL}/forms`, {
        title: 'Sim Form',
        schema: { name: 'Sim Form', pages: [] }
    }, { headers });
    
    const formId = createRes.data.id;
    logger.info('Form created with ID:', { formId });

    // 4. Update Form (Save Draft)
    logger.info('Updating form (save draft)...');
    await axios.put(`${API_URL}/forms/${formId}`, {
        schema: { name: 'Sim Form Updated', pages: [{ id: 'p1' }] }
    }, { headers });

    // 5. Test Get Form (Authenticated) - matches ?mode=test
    logger.info('Testing Get Form (Authenticated)...');
    try {
        const getRes = await axios.get(`${API_URL}/forms/${formId}`, { headers });
        logger.info('Get Form Status:', { status: getRes.status });
        logger.info('Draft Schema Present:', { present: !!getRes.data.draftSchema });
        if (getRes.data.draftSchema?.name === 'Sim Form Updated') {
            logger.info('SUCCESS: Draft schema matches.');
        } else {
            logger.info('FAILURE: Draft schema mismatch.', { draftSchema: getRes.data.draftSchema });
        }
    } catch (e: any) {
        logger.error('Get Form Failed:', { status: e.response?.status, data: e.response?.data });
    }

    // 6. Test Get Public Form (Unauthenticated) - Should fail 404 if not published
    logger.info('Testing Get Public Form (Unauthenticated)...');
    try {
        await axios.get(`${API_URL}/forms/${formId}/public`);
        logger.info('FAILURE: Public endpoint should return 404 for unpublished form');
    } catch (e: any) {
        if (e.response?.status === 404) {
            logger.info('SUCCESS: Public endpoint returned 404 as expected.');
        } else {
            logger.info('Unexpected status for public endpoint:', { status: e.response?.status });
        }
    }

  } catch (e: any) {
    logger.error('Simulation failed:', { message: e.message, data: e.response?.data });
  } finally {
    await prisma.$disconnect();
  }
}

main();
