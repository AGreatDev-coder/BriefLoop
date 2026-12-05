import React from 'react';
import { ProjectBundle } from '../../api';

export type SharedTabKey = 'overview' | 'brief' | 'chat' | 'updates' | 'preview';

interface Props {
  bundle: ProjectBundle;
  role: 'builder' | 'client';
  slim?: boolean;
  onSelectTab: (tab: SharedTabKey) => void;
  onFreeze: () => Promise<void>;
  onCloseProject: () => Promise<void>;
}

export default function NextStepCard({
  bundle,
  role,
  slim = false,
  onSelectTab,
  onFreeze,
  onCloseProject,
}: Props) {
  const { project, open_items, feedback, daily_updates, milestones } = bundle;
  const todayStr = new Date().toISOString().slice(0, 10);

  if (project.status === 'closed') {
    if (slim) {
      return (
        <div className="bg-sand-50 border border-cobalt-600 px-4 py-2.5 flex items-center justify-between text-[14px] text-cobalt-800">
          <span>Project closed · All steps approved.</span>
        </div>
      );
    }
    return (
      <div className="relative bg-sand-50 border border-cobalt-600 shadow-paper p-5 flex items-center justify-between gap-4">
        <div className="tape-strip -top-3 left-6 -rotate-2" />
        <div>
          <p className="text-[14px] font-semibold text-cobalt-600">Project closed</p>
          <p className="mt-0.5 text-[16px] text-cobalt-800">
            All steps are approved and the project is complete.
          </p>
        </div>
      </div>
    );
  }

  let message = '';
  let buttonLabel: string | null = null;
  let action: (() => void) | null = null;
  let isActionNeeded = false;

  if (role === 'builder') {
    const criticalOpenCount = open_items.filter(
      (o) => !o.resolved && o.priority === 'critical'
    ).length;
    const pendingChangeRequests = feedback.filter(
      (f) => !f.decision && f.classification !== 'tweak'
    );
    const hasTodayUpdate =
      daily_updates.some((u) => u.date === todayStr) || project.off_days.includes(todayStr);
    const allStepsApproved =
      milestones.length > 0 && milestones.every((m) => m.status === 'approved');

    if (project.frozen_version === 0 && criticalOpenCount > 0) {
      isActionNeeded = true;
      message =
        criticalOpenCount === 1
          ? '1 important question is still open.'
          : `${criticalOpenCount} important questions are still open.`;
      buttonLabel = 'Go to Brief';
      action = () => onSelectTab('brief');
    } else if (project.frozen_version === 0 && criticalOpenCount === 0) {
      isActionNeeded = true;
      message = 'Your brief is ready. Freeze it to lock the scope.';
      buttonLabel = 'Freeze brief';
      action = onFreeze;
    } else if (pendingChangeRequests.length > 0) {
      isActionNeeded = true;
      message = 'Your client asked for something new.';
      buttonLabel = 'Review request';
      action = () => onSelectTab('overview');
    } else if (!hasTodayUpdate) {
      isActionNeeded = true;
      message = "You have not posted today's update.";
      buttonLabel = 'Post update';
      action = () => onSelectTab('updates');
    } else if (allStepsApproved) {
      isActionNeeded = true;
      message = 'Everything is approved.';
      buttonLabel = 'Close project';
      action = onCloseProject;
    } else {
      message = 'You are on track. Nothing needs you right now.';
    }
  } else {
    const openCount = open_items.filter((o) => !o.resolved).length;
    const doneStep = milestones.find((m) => m.status === 'done');
    const unseenUpdate = daily_updates.some((u) => u.reactions.length === 0);

    if (openCount > 0) {
      isActionNeeded = true;
      message =
        openCount === 1
          ? 'Your builder needs 1 answer.'
          : `Your builder needs ${openCount} answers.`;
      buttonLabel = 'Answer questions';
      action = () => onSelectTab('brief');
    } else if (doneStep) {
      isActionNeeded = true;
      message = `Step '${doneStep.title}' is ready. Take a look.`;
      buttonLabel = 'Review and approve';
      action = () => onSelectTab('overview');
    } else if (unseenUpdate) {
      isActionNeeded = true;
      message = 'New update from your builder.';
      buttonLabel = 'See update';
      action = () => onSelectTab('updates');
    } else {
      message = 'All good. Nothing needs you right now.';
    }
  }

  if (slim) {
    return (
      <div
        className={`bg-sand-50 border px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 ${
          isActionNeeded ? 'border-terracotta-500 border-l-4' : 'border-sand-400'
        }`}
      >
        <p className="text-[14px] text-cobalt-800">
          <span
            className={`font-semibold mr-2 ${
              isActionNeeded ? 'text-terracotta-700' : 'text-cobalt-600'
            }`}
          >
            Next step:
          </span>
          {message}
        </p>
        {buttonLabel && action && (
          <button
            type="button"
            onClick={action}
            className="min-h-[40px] px-4 bg-terracotta-600 text-sand-50 border border-cobalt-950 text-[14px] font-medium hover:bg-terracotta-700 cursor-pointer"
          >
            {buttonLabel}
          </button>
        )}
      </div>
    );
  }

  return (
    <section
      aria-label="Next step"
      className={`relative bg-sand-50 border shadow-paper p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
        isActionNeeded ? 'border-terracotta-500 border-l-4' : 'border-sand-400'
      }`}
    >
      <div className="tape-strip -top-3 left-6 -rotate-2" />
      <div className="space-y-0.5">
        <p
          className={`text-[14px] font-semibold ${
            isActionNeeded ? 'text-terracotta-700' : 'text-cobalt-600'
          }`}
        >
          Next step
        </p>
        <p className="text-[16px] text-cobalt-800 leading-snug">{message}</p>
      </div>

      {buttonLabel && action && (
        <button
          type="button"
          onClick={action}
          className="shrink-0 min-h-[42px] px-5 py-2.5 bg-terracotta-600 text-sand-50 border-2 border-cobalt-950 shadow-paper-sm text-[15px] font-medium hover:bg-terracotta-700 cursor-pointer"
        >
          {buttonLabel}
        </button>
      )}
    </section>
  );
}
