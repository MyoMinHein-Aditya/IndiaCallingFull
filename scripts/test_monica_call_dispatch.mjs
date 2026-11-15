import { NextRequest } from 'next/server';
import jwt from 'jsonwebtoken';
import { db } from '../src/lib/db/db.ts';
import { POST as testCallHandler } from '../src/app/api/agents/[id]/test-call/route.ts';

const SESSION_SECRET = process.env.SESSION_SECRET || 'e7bf6329d47913cf58bb033501a34316fa9c84e1b8b21c43d7890b3aef192b45';

async function testMonicaDispatch() {
  const memberRes = await db.query(
    `SELECT user_id, organization_id, role FROM public.organization_members WHERE organization_id = 'org_1794513153100_wni8a2' LIMIT 1`
  );
  if (memberRes.rowCount === 0) {
    throw new Error('No member found for NexuxStudio');
  }

  const { user_id, organization_id, role } = memberRes.rows[0];

  const token = jwt.sign(
    {
      userId: user_id,
      organizationId: organization_id,
      role: role || 'ORGANIZATION_OWNER',
      email: 'owner@nexuxstudio.com',
      permissions: ['*'],
    },
    SESSION_SECRET,
    { expiresIn: '1h' }
  );

  const req = new NextRequest('http://localhost:3000/api/agents/agent_1794550833065_6uaq3/test-call', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: `ic_session=${token}`,
    },
    body: JSON.stringify({
      recipientPhone: '+919876543210',
      bypassCallingHours: true,
    }),
  });
  req.cookies.set('ic_session', token);

  console.log('Dispatching POST /api/agents/agent_1794550833065_6uaq3/test-call...');
  const res = await testCallHandler(req, {
    params: Promise.resolve({ id: 'agent_1794550833065_6uaq3' }),
  });

  const status = res.status;
  const json = await res.json();
  console.log('HTTP Status:', status);
  console.log('Response JSON:', json);
}

testMonicaDispatch().then(() => process.exit(0)).catch(e => { console.error(e); process.exit(1); });
