import { runMastermind } from './mastermind.js';
import { runWorkhorse, classifyStepKind } from './workhorse.js';
import { runDevilsAdvocate } from './devilsAdvocate.js';
import { DEFAULT_AGENT_CONFIG } from './prompts.js';
import { PLAN_STATUS } from '../utils/constants.js';

function nowTime() {
  const d = new Date();
  return d.toTimeString().slice(0, 8);
}

function makeLogEntry({ round, agent, action, message, status = 'info', issues = [] }) {
  return {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: nowTime(),
    round,
    agent,
    action,
    message,
    status,
    issues: issues.map((i) => ({
      severity: i.severity,
      category: i.category,
      description: i.description,
      suggestedFix: i.suggestedFix,
      affectedStep: i.affectedStep,
    })),
  };
}

/**
 * Resolve which step IDs from Mastermind's plan correspond to the issues returned by Devil's Advocate.
 */
function resolveAffectedStepIds(issues, steps) {
  const stepIds = new Set();
  const validIds = new Set(steps.map((s) => s.id));

  for (const issue of issues) {
    const requested = issue?.affectedStep;
    if (requested && validIds.has(requested)) {
      stepIds.add(requested);
      continue;
    }
    const targetKind = classifyStepKind({
      id: requested,
      title: issue?.category,
      instructions: issue?.description,
    });
    const matched = steps.find((s) => classifyStepKind(s) === targetKind);
    if (matched) {
      stepIds.add(matched.id);
    }
  }

  return Array.from(stepIds);
}

/**
 * Core Agent Trio Orchestrator:
 * 1. Mastermind decomposes the brief + template into dependency-ordered steps.
 * 2. Workhorse executes steps in dependency order.
 * 3. Devil's Advocate runs two-layer review (deterministic validators + LLM critique).
 * 4. If REJECTED and round < maxRounds, only affected steps + issues go back to Workhorse.
 * 5. Emits real-time events for AgentWorkspace UI and returns final plan + full agentLog.
 */
export async function runOrchestration({
  eventInput,
  template,
  agentConfig = DEFAULT_AGENT_CONFIG,
  onEvent,
  onRecordIssueStats,
  aiClient,
}) {
  const maxRounds = Math.min(5, Math.max(1, Number(agentConfig?.maxRounds) || 3));
  const agentLog = [];
  const riskHistory = new Map();

  let agentStatus = {
    mastermind: 'idle',
    workhorse: 'idle',
    devilsAdvocate: 'idle',
  };

  const emit = (payload) => {
    if (typeof onEvent === 'function') {
      onEvent({
        ...payload,
        agentStatus: { ...agentStatus },
        agentLog: [...agentLog],
        risks: Array.from(riskHistory.values()),
      });
    }
  };

  const pushLog = (entry) => {
    agentLog.push(entry);
    return entry;
  };

  // --- STAGE 1: MASTERMIND PLANNING ---
  agentStatus = { mastermind: 'working', workhorse: 'idle', devilsAdvocate: 'idle' };
  emit({
    stage: 'planning',
    round: 1,
    maxRounds,
    statusMessage: 'Mastermind is breaking your event into ordered steps…',
  });

  const mastermindResult = await runMastermind({
    eventInput,
    template,
    agentConfig,
    ...(aiClient ? { aiClient } : {}),
  });

  const steps = mastermindResult.steps;
  agentStatus.mastermind = mastermindResult.skipped ? 'skipped' : 'done';

  pushLog(
    makeLogEntry({
      round: 1,
      agent: 'mastermind',
      action: 'plan_steps',
      status: 'done',
      message: mastermindResult.skipped
        ? `Mastermind disabled — using template workflow (${steps.length} steps).`
        : `${mastermindResult.summary} (${steps.length} steps assigned to Workhorse).`,
    })
  );

  emit({
    stage: 'building',
    round: 1,
    maxRounds,
    steps,
    statusMessage: `Mastermind assigned ${steps.length} steps to Workhorse.`,
  });

  // --- STAGE 2–4: WORKHORSE BUILD & DEVIL'S ADVOCATE REVISION LOOP ---
  let currentDraft = { schedule: [], budget: [], checklist: [], vendorNotes: [] };
  let affectedStepIds = null; // null on round 1 -> executes all steps
  let activeIssues = [];
  let finalVerdict = 'APPROVED';
  let roundsCompleted = 0;

  for (let round = 1; round <= maxRounds; round += 1) {
    roundsCompleted = round;
    const isRevision = round > 1;

    agentStatus.workhorse = 'working';
    agentStatus.devilsAdvocate = isRevision ? 'waiting' : 'idle';

    emit({
      stage: isRevision ? 'fixing' : 'building',
      round,
      maxRounds,
      draft: currentDraft,
      statusMessage: isRevision
        ? `Round ${round}: Workhorse is fixing ${affectedStepIds?.length || 1} flagged step(s)…`
        : `Round 1: Workhorse is executing ${steps.length} steps in dependency order…`,
    });

    const workhorseResult = await runWorkhorse({
      eventInput,
      template,
      steps,
      agentConfig,
      previousDraft: isRevision ? currentDraft : null,
      revisionIssues: isRevision ? activeIssues : [],
      affectedStepIds,
      ...(aiClient ? { aiClient } : {}),
      onStepComplete: ({ step, summary, draft }) => {
        currentDraft = draft;
        pushLog(
          makeLogEntry({
            round,
            agent: 'workhorse',
            action: isRevision ? 'revise_step' : 'execute_step',
            status: 'done',
            message: `[${step.title}] ${summary}`,
          })
        );
        emit({
          stage: isRevision ? 'fixing' : 'building',
          round,
          maxRounds,
          draft: currentDraft,
          statusMessage: `Workhorse finished "${step.title}".`,
        });
      },
    });

    currentDraft = workhorseResult.draft;
    agentStatus.workhorse = workhorseResult.skipped ? 'skipped' : 'done';
    agentStatus.devilsAdvocate = 'working';

    emit({
      stage: 'reviewing',
      round,
      maxRounds,
      draft: currentDraft,
      statusMessage: `Round ${round}: Devil's Advocate is auditing math, timings, and risks…`,
    });

    const review = await runDevilsAdvocate({
      eventInput,
      draft: currentDraft,
      agentConfig,
      round,
      ...(aiClient ? { aiClient } : {}),
    });

    finalVerdict = review.verdict;
    activeIssues = review.issues;

    // Track risk history for the final Risk Report
    if (review.issues.length > 0) {
      // Mark prior risks that did not re-appear as resolved
      const currentKeys = new Set(
        review.issues.map((i) => `${i.category.toLowerCase()}::${i.description.toLowerCase().slice(0, 50)}`)
      );
      for (const [key, risk] of riskHistory.entries()) {
        if (!currentKeys.has(key)) {
          riskHistory.set(key, { ...risk, resolved: true });
        }
      }
      for (const issue of review.issues) {
        const key = `${issue.category.toLowerCase()}::${issue.description.toLowerCase().slice(0, 50)}`;
        riskHistory.set(key, {
          ...issue,
          roundFound: riskHistory.get(key)?.roundFound || round,
          resolved: review.verdict === 'APPROVED',
        });
      }

      if (typeof onRecordIssueStats === 'function') {
        await onRecordIssueStats(review.issues, eventInput.eventType);
      }
    } else {
      // All prior risks resolved cleanly
      for (const [key, risk] of riskHistory.entries()) {
        riskHistory.set(key, { ...risk, resolved: true });
      }
    }

    if (review.verdict === 'APPROVED') {
      agentStatus.devilsAdvocate = 'done';
      pushLog(
        makeLogEntry({
          round,
          agent: 'devilsAdvocate',
          action: 'approve',
          status: 'approved',
          message: `APPROVED after ${round} revision round${round > 1 ? 's' : ''}: ${review.summary}`,
          issues: review.issues,
        })
      );
      emit({
        stage: 'approved',
        round,
        maxRounds,
        draft: currentDraft,
        statusMessage: `Approved by Devil's Advocate after ${round} round${round > 1 ? 's' : ''}.`,
      });
      break;
    }

    // REJECTED
    agentStatus.devilsAdvocate = 'flagged';
    pushLog(
      makeLogEntry({
        round,
        agent: 'devilsAdvocate',
        action: 'reject',
        status: 'rejected',
        message: `REJECTED (Round ${round}/${maxRounds}): ${review.summary} Flagged ${review.issues.length} issue(s).`,
        issues: review.issues,
      })
    );

    if (round < maxRounds) {
      affectedStepIds = resolveAffectedStepIds(review.issues, steps);
      if (affectedStepIds.length === 0) {
        affectedStepIds = steps.map((s) => s.id);
      }
      emit({
        stage: 'fixing',
        round,
        maxRounds,
        draft: currentDraft,
        affectedStepIds,
        statusMessage: `Sending ${affectedStepIds.length} affected step(s) back to Workhorse for Round ${round + 1}.`,
      });
    } else {
      emit({
        stage: 'approved_with_warnings',
        round,
        maxRounds,
        draft: currentDraft,
        statusMessage: `Reached max ${maxRounds} rounds. Plan saved with unresolved warnings in Risk Report.`,
      });
    }
  }

  const finalStatus =
    finalVerdict === 'APPROVED' ? PLAN_STATUS.APPROVED : PLAN_STATUS.APPROVED_WITH_WARNINGS;

  // Ensure any remaining unresolved risks are clearly marked when max rounds was hit
  const finalRisks = Array.from(riskHistory.values()).map((r) => ({
    ...r,
    resolved: finalStatus === PLAN_STATUS.APPROVED ? true : Boolean(r.resolved),
  }));

  return {
    status: finalStatus,
    revisionRounds: roundsCompleted,
    steps,
    schedule: currentDraft.schedule,
    budget: currentDraft.budget,
    checklist: currentDraft.checklist,
    vendorNotes: currentDraft.vendorNotes,
    risks: finalRisks,
    agentLog,
  };
}
