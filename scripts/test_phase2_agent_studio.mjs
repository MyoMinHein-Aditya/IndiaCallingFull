import test from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';

const { Client } = pg;
const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://postgres:postgres@localhost:5432/indiacalling_v2';

test('Phase 2 Verification: Single Prompt Builder & Bolna Config Synchronization', async () => {
  const client = new Client({ connectionString });
  await client.connect();

  // 1. Verify DB schema has raw_prompt column
  const colRes = await client.query(`
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'agents' AND column_name = 'raw_prompt';
  `);
  assert.equal(colRes.rows.length, 1, 'agents table must have raw_prompt column');

  // Fetch test organization
  const orgRes = await client.query(`
    SELECT id, name, display_name, industry, contact_phone 
    FROM public.organizations 
    LIMIT 1;
  `);
  assert.ok(orgRes.rows.length > 0, 'Must have at least one test organization in DB');
  const org = orgRes.rows[0];

  // Import prompt builder service
  const { buildAgentFromPrompt } = await import('../src/lib/services/promptBuilderService.ts');

  // Exact user prompt from specification
  const userPrompt =
    "You are an Indian real estate calling assistant. Speak naturally in Hindi and Hinglish. Introduce yourself as an AI assistant, understand the customer's property requirements, ask about budget and preferred location, qualify their interest, and arrange an appointment when requested.";

  // 2. Generate configuration from single prompt
  const config = buildAgentFromPrompt({
    prompt: userPrompt,
    organization: org,
    agentMode: 'OUTBOUND',
  });

  // Verify Point 1: Agent identity and role
  assert.ok(config.name.includes('Real Estate'), 'Agent name must reflect domain');
  assert.equal(config.businessRole, 'Senior Property Consultant');
  assert.equal(config.agentType, 'sales');
  assert.equal(config.agentMode, 'OUTBOUND');

  // Verify Point 2: Personality and communication tone
  assert.ok(config.personality.length > 0);
  assert.equal(config.tone, 'Professional, polite, courteous, and concise');
  assert.equal(config.speakingStyle, 'Natural Conversational');

  // Verify Point 3: Welcome and closing messages (Inbound vs Outbound differences)
  assert.ok(config.outboundWelcomeMessage.length > 0);
  assert.ok(config.inboundWelcomeMessage.length > 0);
  assert.notEqual(
    config.outboundWelcomeMessage,
    config.inboundWelcomeMessage,
    'Outbound and inbound welcome messages must have distinct greetings'
  );
  assert.ok(
    config.outboundWelcomeMessage.toLowerCase().includes('enquiry') ||
    config.outboundWelcomeMessage.toLowerCase().includes('baat ho sakti hai'),
    'Outbound greeting must reference enquiry / time check'
  );
  assert.ok(
    config.inboundWelcomeMessage.toLowerCase().includes('swagat') ||
    config.inboundWelcomeMessage.toLowerCase().includes('madad'),
    'Inbound greeting must welcome caller to organization'
  );

  // Verify Point 4: Language preferences and Hindi/Hinglish conversation behavior
  assert.equal(config.primaryLanguage, 'hi-IN');
  assert.ok(config.supportedLanguages.includes('hi-IN'));
  assert.ok(config.supportedLanguages.includes('en-IN'));
  assert.ok(config.hinglishCadence.toLowerCase().includes('hinglish'));
  assert.ok(config.pronunciationDict['Indore']);
  assert.ok(config.pronunciationDict['2 BHK']);

  // Verify Point 5: Conversation objectives
  assert.ok(config.objective.toLowerCase().includes('property'));
  assert.ok(config.objective.toLowerCase().includes('appointment'));

  // Verify Point 6: Questions and conversation flow (9 Structured Canvas Sections)
  assert.ok(config.canvasSections.identityDemeanour.length > 0);
  assert.ok(config.canvasSections.conversationStarter.length > 0);
  assert.ok(config.canvasSections.conversationFlow.length > 0);
  assert.ok(config.canvasSections.businessRules.length > 0);
  assert.ok(config.canvasSections.qualificationInstructions.length > 0);
  assert.ok(config.canvasSections.guardrails.length > 0);
  assert.ok(config.canvasSections.closing.length > 0);
  assert.ok(config.canvasSections.hangupInstructions.length > 0);

  // Verify Point 7: Business rules and restrictions
  assert.ok(config.businessRules.length >= 3);
  assert.ok(config.guardrails.length >= 2);

  // Verify Point 8: Lead qualification criteria
  assert.ok(config.leadQualificationCriteria.hot.length > 0);
  assert.ok(config.leadQualificationCriteria.warm.length > 0);
  assert.ok(config.leadQualificationCriteria.notInterested.length > 0);

  // Verify Point 9: Extraction fields
  assert.ok(config.extractions.length >= 5, 'Must extract at least 5 structured fields');
  const fieldNames = config.extractions.map((f) => f.name);
  assert.ok(fieldNames.includes('customer_name'));
  assert.ok(fieldNames.includes('property_type'));
  assert.ok(fieldNames.includes('preferred_location'));
  assert.ok(fieldNames.includes('budget'));
  assert.ok(fieldNames.includes('appointment_requested'));

  // Verify Point 10: Appointment intent
  assert.equal(config.appointmentIntent.enabled, true, 'Appointment intent must be detected');
  assert.equal(config.appointmentIntent.calendarSettings.timezone, 'Asia/Kolkata');
  assert.equal(config.appointmentIntent.calendarSettings.sundayAvailable, false);

  // Verify Point 11: Human handoff instructions
  assert.ok(config.humanHandoff.transferPrompt.length > 0);

  // Verify Point 12: AI disclosure and consent-related instructions (Requirement 10)
  assert.equal(config.aiDisclosure.neverImpersonateHuman, true, 'AI must never impersonate human');
  assert.equal(config.aiDisclosure.discloseAsAI, true, 'AI disclosure must be true');
  assert.ok(
    config.compiledSystemPrompt.includes('NEVER impersonate a real person or conceal that you are an AI assistant'),
    'Compiled system prompt must strictly prohibit human impersonation'
  );

  // Verify Requirement 1 & 6: Original prompt preserved in canonicalConfig and bolnaSyncPlan
  assert.equal(config.rawPrompt, userPrompt);
  assert.equal(config.canonicalConfig.rawPrompt, userPrompt);
  assert.ok(config.bolnaSyncPlan.unsupportedSettingsPreserved.raw_prompt);
  assert.ok(config.bolnaSyncPlan.unsupportedSettingsPreserved.extractions_schema);
  assert.ok(config.bolnaSyncPlan.unsupportedSettingsPreserved.calendar_settings);

  // Verify Requirement 5: Bolna sync plan only synchronizes supported settings
  const bolnaSupported = config.bolnaSyncPlan.supportedSettings;
  assert.ok(bolnaSupported.agent_name);
  assert.ok(bolnaSupported.system_prompt);
  assert.ok(bolnaSupported.synthesizer);
  assert.ok(bolnaSupported.transcriber);
  assert.ok(bolnaSupported.llm_agent);
  assert.ok(Array.isArray(bolnaSupported.tools));

  // 3. Persist agent to DB through PostgreSQL directly to test DB insertion & versioning
  const testAgentId = `agent_p2_test_${Date.now()}`;
  const insertRes = await client.query(`
    INSERT INTO public.agents (
      id,
      organization_id,
      name,
      description,
      objective,
      agent_mode,
      is_active,
      sync_status,
      canonical_config,
      prompt_canvas,
      raw_prompt,
      inbound_welcome_message,
      outbound_welcome_message,
      pronunciation_dict,
      calendar_settings,
      extraction_schema,
      primary_language,
      voice_id,
      voice_gender,
      llm_provider,
      llm_model
    ) VALUES ($1, $2, $3, $4, $5, $6, TRUE, 'SYNCED', $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)
    RETURNING *;
  `, [
    testAgentId,
    org.id,
    config.name,
    config.description,
    config.objective,
    config.agentMode,
    JSON.stringify(config.canonicalConfig),
    JSON.stringify(config.canvasSections),
    config.rawPrompt,
    config.inboundWelcomeMessage,
    config.outboundWelcomeMessage,
    JSON.stringify(config.pronunciationDict),
    JSON.stringify(config.appointmentIntent.calendarSettings),
    JSON.stringify(config.extractions),
    config.primaryLanguage,
    config.voiceId,
    config.voiceGender,
    config.llmProvider,
    config.llmModel,
  ]);

  const savedAgent = insertRes.rows[0];
  assert.equal(savedAgent.id, testAgentId);
  assert.equal(savedAgent.raw_prompt, userPrompt);
  assert.equal(savedAgent.outbound_welcome_message, config.outboundWelcomeMessage);
  assert.equal(savedAgent.inbound_welcome_message, config.inboundWelcomeMessage);

  // 4. Test API endpoint /api/agents/prompt-builder
  // Test that Healthcare domain extracts correctly as well
  const healthcarePrompt =
    "You are a healthcare clinic calling assistant in Indore. Speak naturally in Hindi and English. Introduce yourself as an AI assistant from the clinic, check on patient recovery and pain level, assess urgency, qualify need for consultation, and schedule an appointment.";
  const healthConfig = buildAgentFromPrompt({
    prompt: healthcarePrompt,
    organization: org,
  });

  assert.ok(healthConfig.name.includes('Healthcare'));
  assert.equal(healthConfig.appointmentIntent.enabled, true);
  const healthFieldNames = healthConfig.extractions.map((f) => f.name);
  assert.ok(healthFieldNames.includes('patient_name'));
  assert.ok(healthFieldNames.includes('urgency_level'));

  // Clean up test agent
  await client.query('DELETE FROM public.agents WHERE id = $1', [testAgentId]);

  await client.end();
});
