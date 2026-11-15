import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';

const { Client } = pg;
const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://postgres:postgres@localhost:5432/indiacalling_v2';

test('Phase 3 Verification: Knowledge Base, Multi-Source Ingestion, RAG & Tenant Isolation', async () => {
  const client = new Client({ connectionString });
  await client.connect();

  // 1. Verify PostgreSQL Schema
  const tblRes = await client.query(`
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
      AND table_name IN ('knowledge_documents', 'knowledge_chunks');
  `);
  const tables = tblRes.rows.map((r) => r.table_name);
  assert.ok(tables.includes('knowledge_documents'), 'knowledge_documents table must exist');
  assert.ok(tables.includes('knowledge_chunks'), 'knowledge_chunks table must exist');

  // Fetch two distinct organizations for cross-tenant isolation testing
  const orgsRes = await client.query(`SELECT id, name FROM public.organizations ORDER BY created_at ASC LIMIT 2;`);
  assert.ok(orgsRes.rows.length >= 1, 'Must have at least one organization in DB');
  const orgA = orgsRes.rows[0];
  const orgB = orgsRes.rows[1] || { id: 'org_test_isolated_tenant_b', name: 'Isolated Competitor Corp' };

  // Import knowledge service
  const {
    ingestKnowledgeDocument,
    reprocessKnowledgeDocument,
    updateKnowledgeDocument,
    deleteKnowledgeDocument,
    searchKnowledgeChunks,
    extractTextFromUrl,
    MAX_FILE_SIZE_BYTES,
  } = await import('../src/lib/services/knowledgeService.ts');

  // ---------------------------------------------------------------------------
  // 2. Multi-Source Ingestion Test
  // ---------------------------------------------------------------------------

  // 2a. Document Ingestion (Plain text / file buffer)
  const testAgentId = `agent_p3_${Date.now()}`;
  const docA = await ingestKnowledgeDocument({
    organizationId: orgA.id,
    title: 'Prestige Lakeside 3BHK Pricing & Floor Plan',
    sourceType: 'document',
    contentText:
      'Prestige Lakeside offers luxury 3 BHK apartments in Whitefield, Bengaluru starting from ₹1.45 Crore. ' +
      'Amenities include an Olympic-sized swimming pool, badminton court, 24/7 security, and clubhouse. ' +
      'Possession is scheduled for December 2026 with 80% open landscaped spaces.',
    associatedAgentIds: [testAgentId],
  });

  assert.ok(docA.id.startsWith('kdoc_'));
  assert.equal(docA.status, 'INDEXED');
  assert.ok((docA.metadata?.chunkCount || 0) >= 1, 'Document must have at least 1 indexed chunk');

  // Verify chunks in database
  const chunkRes = await client.query(
    `SELECT COUNT(*)::int AS count FROM public.knowledge_chunks WHERE document_id = $1 AND organization_id = $2;`,
    [docA.id, orgA.id]
  );
  assert.ok(chunkRes.rows[0].count >= 1, 'Chunks must be stored in knowledge_chunks table');

  // 2b. Manual FAQs Ingestion
  const faqDoc = await ingestKnowledgeDocument({
    organizationId: orgA.id,
    title: 'Site Visit & Booking FAQs',
    sourceType: 'faq',
    faqs: [
      {
        question: 'What are the visiting hours for the sample flat?',
        answer: 'Sample flats are open for in-person site visits from 10:00 AM to 6:00 PM IST from Monday to Saturday.',
      },
      {
        question: 'What is the initial booking deposit amount?',
        answer: 'The initial booking token amount is ₹2,00,000 via NEFT or RTGS, fully refundable within 15 days.',
      },
    ],
    associatedAgentIds: [testAgentId],
  });

  assert.equal(faqDoc.status, 'INDEXED');
  assert.equal(faqDoc.metadata?.sourceType, 'faq');
  assert.ok(faqDoc.content_text.includes('10:00 AM to 6:00 PM IST'));

  // 2c. Business Policy Ingestion
  const policyDoc = await ingestKnowledgeDocument({
    organizationId: orgA.id,
    title: 'Cancellation & Refund Guidelines',
    sourceType: 'policy',
    contentText:
      'Cancellation requests submitted within 15 days of booking receive a 100% refund. ' +
      'After 15 days, a 1% processing charge applies on the total agreement value.',
    associatedAgentIds: [testAgentId],
  });

  assert.equal(policyDoc.status, 'INDEXED');
  assert.equal(policyDoc.metadata?.sourceType, 'policy');

  // ---------------------------------------------------------------------------
  // 3. Duplicate Prevention Test
  // ---------------------------------------------------------------------------
  await assert.rejects(
    async () => {
      await ingestKnowledgeDocument({
        organizationId: orgA.id,
        title: 'Duplicate Attempt of Prestige Lakeside',
        sourceType: 'document',
        contentText:
          'Prestige Lakeside offers luxury 3 BHK apartments in Whitefield, Bengaluru starting from ₹1.45 Crore. ' +
          'Amenities include an Olympic-sized swimming pool, badminton court, 24/7 security, and clubhouse. ' +
          'Possession is scheduled for December 2026 with 80% open landscaped spaces.',
      });
    },
    /Duplicate source detected/i,
    'Must prevent duplicate source ingestion within the same organization'
  );

  // ---------------------------------------------------------------------------
  // 4. SSRF URL Protection Test
  // ---------------------------------------------------------------------------
  await assert.rejects(
    async () => {
      await extractTextFromUrl('http://127.0.0.1:8080/admin');
    },
    /strictly prohibited/i,
    'Must reject private IP / loopback URLs to protect against SSRF'
  );

  await assert.rejects(
    async () => {
      await extractTextFromUrl('http://localhost:3000');
    },
    /strictly prohibited/i,
    'Must reject localhost URLs'
  );

  // ---------------------------------------------------------------------------
  // 5. File Size Limit Test
  // ---------------------------------------------------------------------------
  await assert.rejects(
    async () => {
      const hugeBuffer = Buffer.alloc(MAX_FILE_SIZE_BYTES + 1024);
      await ingestKnowledgeDocument({
        organizationId: orgA.id,
        title: 'Huge File',
        sourceType: 'document',
        fileBuffer: hugeBuffer,
        fileName: 'huge.pdf',
      });
    },
    /exceeds maximum allowed size of 10 MB/i,
    'Must enforce 10MB maximum file size limit'
  );

  // ---------------------------------------------------------------------------
  // 6. RAG Search, Retrieval & Tenant Isolation Test
  // ---------------------------------------------------------------------------
  // 6a. Search within orgA returns matching chunks
  const searchResultsA = await searchKnowledgeChunks({
    organizationId: orgA.id,
    query: 'What is the price of 3 BHK in Whitefield?',
    agentId: testAgentId,
  });

  assert.ok(searchResultsA.length > 0, 'Must retrieve relevant chunks for matching query');
  assert.equal(searchResultsA[0].documentId, docA.id);
  assert.ok(searchResultsA[0].chunkText.includes('₹1.45 Crore'));
  assert.ok(searchResultsA[0].score > 0);

  // 6b. Strict Tenant Isolation: orgB searching for orgA content MUST return 0 results
  const searchResultsB = await searchKnowledgeChunks({
    organizationId: orgB.id,
    query: 'What is the price of 3 BHK in Whitefield?',
  });
  assert.equal(
    searchResultsB.length,
    0,
    'Cross-tenant isolation violation: Org B must NEVER see Org A knowledge chunks!'
  );

  // ---------------------------------------------------------------------------
  // 7. Reprocessing Test
  // ---------------------------------------------------------------------------
  const reprocessedDoc = await reprocessKnowledgeDocument(docA.id, orgA.id);
  assert.equal(reprocessedDoc.status, 'INDEXED');
  assert.ok(reprocessedDoc.metadata?.lastIndexedAt);

  // ---------------------------------------------------------------------------
  // 8. Update & Agent Association Test
  // ---------------------------------------------------------------------------
  const newAgentId = `agent_p3_second_${Date.now()}`;
  const updatedDoc = await updateKnowledgeDocument(docA.id, orgA.id, {
    title: 'Prestige Lakeside 3BHK Premium Edition Guide',
    associatedAgentIds: [testAgentId, newAgentId],
  });
  assert.equal(updatedDoc.title, 'Prestige Lakeside 3BHK Premium Edition Guide');
  assert.ok(updatedDoc.metadata?.associatedAgentIds?.includes(newAgentId));

  // ---------------------------------------------------------------------------
  // 9. Document Deletion & Cascading Chunk Cleanup Test
  // ---------------------------------------------------------------------------
  await deleteKnowledgeDocument(docA.id, orgA.id);
  await deleteKnowledgeDocument(faqDoc.id, orgA.id);
  await deleteKnowledgeDocument(policyDoc.id, orgA.id);

  // Verify documents deleted
  const checkDocs = await client.query(
    `SELECT id FROM public.knowledge_documents WHERE id IN ($1, $2, $3);`,
    [docA.id, faqDoc.id, policyDoc.id]
  );
  assert.equal(checkDocs.rowCount, 0, 'Knowledge documents must be deleted');

  // Verify chunks deleted (zero orphaned chunks)
  const checkChunks = await client.query(
    `SELECT id FROM public.knowledge_chunks WHERE document_id IN ($1, $2, $3);`,
    [docA.id, faqDoc.id, policyDoc.id]
  );
  assert.equal(checkChunks.rowCount, 0, 'Associated vector chunks must be completely wiped on deletion');

  await client.end();
});
