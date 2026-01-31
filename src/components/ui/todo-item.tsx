"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence, LayoutGroup, useReducedMotion } from "framer-motion";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  CheckmarkCircle02Icon,
  Calendar03Icon,
  Flag02Icon,
  Tick02Icon,
  Folder02Icon,
  Tag01Icon,
  ArrowDown01Icon,
  ArrowUp01Icon,
} from "@hugeicons/core-free-icons";
import clsx from "clsx";

// ============================================================================
// Types
// ============================================================================

export type TodoPriority = "high" | "medium" | "low" | "none";
export type TodoStatus = "pending" | "in-review" | "reviewed";

export interface TodoLabel {
  id: string;
  name: string;
  color?: string;
  active?: boolean;
}

export interface TodoSubtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface TodoProject {
  id: string;
  name: string;
  color?: string;
}

export interface TodoItemProps {
  id: string;
  title: string;
  description?: string;
  completed: boolean;
  priority: TodoPriority;
  dueDate?: string | Date;
  labels?: TodoLabel[];
  subtasks?: TodoSubtask[];
  project?: TodoProject;
  onToggleComplete?: (id: string, completed: boolean) => void;
  onPriorityChange?: (id: string, priority: TodoPriority) => void;
  onDueDateChange?: (id: string, dueDate: Date) => void;
  onSubtaskToggle?: (id: string, subtaskId: string, completed: boolean) => void;
  onLabelToggle?: (id: string, labelId: string) => void;
  onStatusChange?: (id: string, status: TodoStatus) => void;
  onClick?: (id: string) => void;
  className?: string;
}

// ============================================================================
// Priority Configuration
// ============================================================================

const priorityOrder: TodoPriority[] = ["none", "low", "medium", "high"];

export const priorityConfig = {
  high: {
    textColor: "text-red-500 dark:text-red-400",
    bgColor: "bg-red-500/15",
    borderColor: "border-red-500/30",
    color: "#ef4444",
    label: "High",
    emoji: "🔴",
  },
  medium: {
    textColor: "text-amber-500 dark:text-amber-400",
    bgColor: "bg-amber-500/15",
    borderColor: "border-amber-500/30",
    color: "#f59e0b",
    label: "Medium",
    emoji: "🟡",
  },
  low: {
    textColor: "text-sky-500 dark:text-sky-400",
    bgColor: "bg-sky-500/15",
    borderColor: "border-sky-500/30",
    color: "#0ea5e9",
    label: "Low",
    emoji: "🔵",
  },
  none: {
    textColor: "text-zinc-500 dark:text-zinc-500",
    bgColor: "bg-zinc-500/10",
    borderColor: "border-zinc-500/20",
    color: "#71717a",
    label: "None",
    emoji: "⚪",
  },
} as const;

// ============================================================================
// Animation Configuration (Emil Kowalski Best Practices + Master Guide v2.0)
// ============================================================================

// iOS-style cubic-bezier for smooth transitions (ease-ios-drawer)
const easeOutCubic = [0.32, 0.72, 0, 1] as const;

// Quick transition: under 300ms (timing-under-300ms, timing-300ms-max)
const quickTransition = {
  duration: 0.15,
  ease: easeOutCubic,
};

// Standard UI transition (timing-faster-better)
const standardTransition = {
  duration: 0.2,
  ease: easeOutCubic,
};

// Layout morph transition - spring-based for natural motion
const layoutMorphTransition = {
  type: "spring" as const,
  stiffness: 400,
  damping: 30,
  mass: 0.8,
};

// Snappy spring for quick feedback (spring-params-balanced)
const snappySpring = {
  type: "spring" as const,
  stiffness: 600,
  damping: 35,
};

// Bouncy spring for celebratory moments
const bouncySpring = {
  type: "spring" as const,
  stiffness: 400,
  damping: 20,
};

// Tap animation: scale to 0.97 (transform-scale-097, physics-subtle-deformation)
const tapAnimation = { scale: 0.97 };
const subtleTap = { scale: 0.96 };

// ============================================================================
// Utility Functions
// ============================================================================

function formatDueDate(dueDate: string | Date): {
  text: string;
  isOverdue: boolean;
  isToday: boolean;
  isTomorrow: boolean;
} {
  const date = typeof dueDate === "string" ? new Date(dueDate) : dueDate;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dateOnly = new Date(date.getFullYear(), date.getMonth(), date.getDate());

  const diffTime = dateOnly.getTime() - today.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

  const isOverdue = diffDays < 0;
  const isToday = diffDays === 0;
  const isTomorrow = diffDays === 1;

  let text: string;

  if (isToday) {
    text = "Today";
  } else if (isTomorrow) {
    text = "Tomorrow";
  } else if (diffDays === -1) {
    text = "Yesterday";
  } else if (isOverdue) {
    const daysAgo = Math.abs(diffDays);
    text = `${daysAgo}d ago`;
  } else if (diffDays > 1 && diffDays <= 7) {
    text = date.toLocaleDateString("en-US", { weekday: "short" });
  } else {
    text = date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  }

  return { text, isOverdue, isToday, isTomorrow };
}

function getNextDueDate(current?: Date): Date {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  
  if (!current) return today;
  
  const currentDate = new Date(current.getFullYear(), current.getMonth(), current.getDate());
  const diffDays = Math.round((currentDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  
  if (diffDays < 0) {
    return today;
  } else if (diffDays === 0) {
    return new Date(today.getTime() + 24 * 60 * 60 * 1000);
  } else if (diffDays === 1) {
    return new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
  } else {
    return today;
  }
}

function getCompletedSubtasksCount(subtasks: TodoSubtask[]): number {
  return subtasks.filter((s) => s.completed).length;
}

// ============================================================================
// Dashed Circle Component (Reusable)
// ============================================================================

interface DashedCircleProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
  animate?: boolean;
}

function DashedCircle({ 
  size = 28, 
  color = "#71717a", 
  strokeWidth = 2.5,
  animate = true 
}: DashedCircleProps) {
  const radius = (size - strokeWidth) / 2;
  const center = size / 2;

  return (
    <svg
      className="shrink-0"
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <motion.circle
        cx={center}
        cy={center}
        r={radius}
        stroke={color}
        strokeWidth={strokeWidth}
        strokeDasharray="4 4"
        strokeLinecap="round"
        fill="transparent"
        initial={{ rotate: 0 }}
        animate={animate ? { rotate: 360 } : {}}
        transition={animate ? { duration: 20, repeat: Infinity, ease: "linear" } : {}}
        style={{ transformOrigin: "center" }}
      />
    </svg>
  );
}

// ============================================================================
// Interactive Checkbox Component
// ============================================================================

interface CheckboxProps {
  checked: boolean;
  priority: TodoPriority;
  onChange: () => void;
}

function Checkbox({ checked, priority, onChange }: CheckboxProps) {
  const config = priorityConfig[priority];
  const shouldReduceMotion = useReducedMotion();

  return (
    <motion.button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onChange();
      }}
      className={clsx(
        "relative flex items-center justify-center w-7 h-7 rounded-full",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-emerald-500",
        "transition-shadow duration-150"
      )}
      whileTap={tapAnimation}
      transition={snappySpring}
      aria-label={checked ? "Mark as incomplete" : "Mark as complete"}
    >
      <AnimatePresence mode="wait">
        {checked ? (
          <motion.div
            key="checked"
            initial={shouldReduceMotion ? { opacity: 0 } : { scale: 0.5, opacity: 0, rotate: -180 }}
            animate={shouldReduceMotion ? { opacity: 1 } : { scale: 1, opacity: 1, rotate: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { scale: 0.5, opacity: 0, rotate: 180 }}
            transition={bouncySpring}
            className="flex items-center justify-center w-7 h-7 bg-emerald-500 rounded-full shadow-lg shadow-emerald-500/30"
          >
            <motion.div
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.2, delay: 0.1 }}
            >
              <HugeiconsIcon
                icon={CheckmarkCircle02Icon}
                className="w-7 h-7 text-white"
                strokeWidth={2.5}
              />
            </motion.div>
          </motion.div>
        ) : (
          <motion.div
            key="unchecked"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            transition={snappySpring}
            className="relative w-7 h-7"
          >
            <DashedCircle size={28} color={config.color} />
          </motion.div>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

// ============================================================================
// Interactive Priority Badge
// ============================================================================

interface PriorityBadgeProps {
  priority: TodoPriority;
  onCycle: () => void;
  disabled?: boolean;
}

function PriorityBadge({ priority, onCycle, disabled }: PriorityBadgeProps) {
  const config = priorityConfig[priority];

  return (
    <motion.button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onCycle();
      }}
      disabled={disabled}
      className={clsx(
        "inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-full",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1",
        "cursor-pointer select-none",
        disabled && "opacity-50 cursor-not-allowed"
      )}
      style={{
        backgroundColor: `${config.color}20`,
        color: config.color,
      }}
      whileTap={disabled ? undefined : subtleTap}
      transition={snappySpring}
      layout
    >
      <motion.div
        key={priority}
        initial={{ rotate: -90, scale: 0.5 }}
        animate={{ rotate: 0, scale: 1 }}
        transition={bouncySpring}
      >
        <HugeiconsIcon icon={Flag02Icon} className="w-3.5 h-3.5" />
      </motion.div>
      <motion.span
        key={`label-${priority}`}
        initial={{ opacity: 0, x: -5 }}
        animate={{ opacity: 1, x: 0 }}
        transition={quickTransition}
      >
        {config.label}
      </motion.span>
    </motion.button>
  );
}

// ============================================================================
// Interactive Due Date Badge
// ============================================================================

interface DueDateBadgeProps {
  dueDate?: Date | string;
  completed: boolean;
  onCycle: () => void;
}

function DueDateBadge({ dueDate, completed, onCycle }: DueDateBadgeProps) {
  if (!dueDate) return null;
  
  const info = formatDueDate(dueDate);
  const isUrgent = (info.isOverdue || info.isToday) && !completed;
  
  const color = info.isOverdue && !completed
    ? "#ef4444"
    : info.isToday && !completed
    ? "#f97316"
    : "#71717a";

  return (
    <motion.button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onCycle();
      }}
      className={clsx(
        "inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-full",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1",
        "cursor-pointer select-none"
      )}
      style={{
        backgroundColor: `${color}15`,
        color: color,
      }}
      whileTap={subtleTap}
      transition={snappySpring}
      layout
    >
      <motion.div
        animate={{ 
          rotate: isUrgent ? [0, -10, 10, -5, 5, 0] : 0,
        }}
        transition={{ 
          duration: 0.5, 
          repeat: isUrgent ? Infinity : 0, 
          repeatDelay: 3 
        }}
      >
        <HugeiconsIcon icon={Calendar03Icon} className="w-3.5 h-3.5" />
      </motion.div>
      <motion.span
        key={info.text}
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={quickTransition}
      >
        {info.text}
      </motion.span>
    </motion.button>
  );
}

// ============================================================================
// Interactive Project Badge
// ============================================================================

interface ProjectBadgeProps {
  project: TodoProject;
  onTap?: () => void;
}

function ProjectBadge({ project, onTap }: ProjectBadgeProps) {
  const color = project.color || "#8b5cf6";

  return (
    <motion.button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onTap?.();
      }}
      className={clsx(
        "inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-full",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1",
        "cursor-pointer select-none"
      )}
      style={{
        backgroundColor: `${color}15`,
        color: color,
      }}
      whileTap={subtleTap}
      transition={snappySpring}
      layout
    >
      <HugeiconsIcon icon={Folder02Icon} className="w-3.5 h-3.5" />
      <span>{project.name}</span>
    </motion.button>
  );
}

// ============================================================================
// Environment Badge Component (Cycles: Development → Production → Deployed)
// ============================================================================

type EnvironmentState = "development" | "production" | "deployed";

const environmentConfig: Record<EnvironmentState, { label: string; color: string }> = {
  development: { label: "Development", color: "#3b82f6" },
  production: { label: "Production", color: "#f59e0b" },
  deployed: { label: "Deployed", color: "#10b981" },
};

const environmentOrder: EnvironmentState[] = ["development", "production", "deployed"];

interface EnvironmentBadgeProps {
  environment: EnvironmentState;
  onCycle: () => void;
}

function EnvironmentBadge({ environment, onCycle }: EnvironmentBadgeProps) {
  const config = environmentConfig[environment];

  return (
    <motion.button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onCycle();
      }}
      className={clsx(
        "inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-full",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1",
        "cursor-pointer select-none overflow-hidden"
      )}
      style={{
        backgroundColor: `${config.color}20`,
        color: config.color,
      }}
      whileTap={subtleTap}
      transition={snappySpring}
      layout
    >
      <HugeiconsIcon icon={Tag01Icon} className="w-3 h-3" />
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={environment}
          initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: -8, filter: "blur(4px)" }}
          transition={{ duration: 0.15, ease: easeOutCubic }}
          className="inline-block"
        >
          {config.label}
        </motion.span>
      </AnimatePresence>
    </motion.button>
  );
}

// ============================================================================
// Expandable Subtasks Section
// ============================================================================

interface SubtasksSectionProps {
  subtasks: TodoSubtask[];
  onToggleSubtask: (subtaskId: string) => void;
}

function SubtasksSection({ subtasks, onToggleSubtask }: SubtasksSectionProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const completedCount = getCompletedSubtasksCount(subtasks);
  const totalCount = subtasks.length;
  const progress = totalCount > 0 ? completedCount / totalCount : 0;

  return (
    <div className="w-full">
      <motion.button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsExpanded(!isExpanded);
        }}
        className={clsx(
          "inline-flex items-center gap-2 px-2.5 py-1.5 text-xs font-semibold rounded-full",
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1",
          "cursor-pointer select-none",
          "bg-zinc-500/10 text-zinc-400"
        )}
        whileTap={subtleTap}
        transition={snappySpring}
      >
        <HugeiconsIcon icon={Tick02Icon} className="w-3.5 h-3.5" />
        <span>{completedCount}/{totalCount}</span>
        
        <svg className="w-4 h-4 -rotate-90" viewBox="0 0 20 20">
          <circle
            cx="10"
            cy="10"
            r="8"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            opacity={0.2}
          />
          <motion.circle
            cx="10"
            cy="10"
            r="8"
            fill="none"
            stroke="#10b981"
            strokeWidth="2"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: progress }}
            transition={standardTransition}
            style={{
              strokeDasharray: "50.27",
              strokeDashoffset: 0,
            }}
          />
        </svg>
        
        <motion.div
          animate={{ rotate: isExpanded ? 180 : 0 }}
          transition={snappySpring}
        >
          <HugeiconsIcon icon={ArrowDown01Icon} className="w-3 h-3" />
        </motion.div>
      </motion.button>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={standardTransition}
            className="overflow-hidden"
          >
            <div className="pt-3 space-y-2">
              {subtasks.map((subtask, index) => (
                <motion.div
                  key={subtask.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ ...quickTransition, delay: index * 0.03 }}
                  className="flex items-center gap-2"
                >
                  <motion.button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSubtask(subtask.id);
                    }}
                    className={clsx(
                      "flex items-center justify-center w-5 h-5 rounded-full",
                      "focus:outline-none focus-visible:ring-2",
                      subtask.completed
                        ? "bg-emerald-500"
                        : "border-2 border-zinc-600"
                    )}
                    whileTap={tapAnimation}
                    transition={snappySpring}
                  >
                    <AnimatePresence>
                      {subtask.completed && (
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          exit={{ scale: 0 }}
                          transition={bouncySpring}
                        >
                          <svg className="w-3 h-3 text-white" viewBox="0 0 12 12" fill="none">
                            <motion.path
                              d="M2 6L5 9L10 3"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              initial={{ pathLength: 0 }}
                              animate={{ pathLength: 1 }}
                              transition={{ duration: 0.2 }}
                            />
                          </svg>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.button>
                  <motion.span
                    className={clsx(
                      "text-sm",
                      subtask.completed
                        ? "text-zinc-500 line-through"
                        : "text-zinc-300"
                    )}
                    animate={{ opacity: subtask.completed ? 0.5 : 1 }}
                    transition={quickTransition}
                  >
                    {subtask.title}
                  </motion.span>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ============================================================================
// Collapsed Pill Component
// ============================================================================

interface CollapsedPillProps {
  title: string;
  priority: TodoPriority;
  status: TodoStatus;
  onOpen: () => void;
}

function CollapsedPill({ title, priority, status, onOpen }: CollapsedPillProps) {
  const config = priorityConfig[priority];
  const isReviewed = status === "reviewed";

  return (
    <motion.div
      layout
      layoutId="todo-card"
      transition={layoutMorphTransition}
      className={clsx(
        "inline-flex items-center gap-3 px-4 py-3 rounded-full",
        "bg-zinc-900/90 backdrop-blur-sm",
        "border border-zinc-800/60",
        "shadow-lg shadow-black/20",
        isReviewed && "opacity-60"
      )}
      style={{ willChange: "transform", originX: 0, originY: 0 }}
    >
      {/* Dashed Circle or Checked */}
      <div className="shrink-0">
        {isReviewed ? (
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={bouncySpring}
            className="flex items-center justify-center w-6 h-6 bg-emerald-500 rounded-full"
          >
            <svg className="w-3.5 h-3.5 text-white" viewBox="0 0 12 12" fill="none">
              <path
                d="M2 6L5 9L10 3"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </motion.div>
        ) : (
          <DashedCircle size={24} color={config.color} strokeWidth={2} />
        )}
      </div>

      {/* Title */}
      <motion.span
        className={clsx(
          "text-sm font-medium",
          isReviewed ? "text-zinc-500 line-through" : "text-zinc-200"
        )}
        layout
      >
        {title}
      </motion.span>

      {/* Open Request Button or Status */}
      {isReviewed ? (
        <motion.span
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={quickTransition}
          className="text-xs font-medium text-emerald-500 px-2.5 py-1 bg-emerald-500/15 rounded-full"
        >
          Request reviewed
        </motion.span>
      ) : (
        <motion.button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpen();
          }}
          className={clsx(
            "text-xs font-semibold px-3 py-1.5 rounded-full",
            "bg-blue-500/15 text-blue-400",
            "focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500",
            "cursor-pointer select-none"
          )}
          whileTap={tapAnimation}
          transition={snappySpring}
        >
          Open request
        </motion.button>
      )}
    </motion.div>
  );
}

// ============================================================================
// Expanded Card Content
// ============================================================================

interface ExpandedCardProps {
  id: string;
  title: string;
  description?: string;
  completed: boolean;
  priority: TodoPriority;
  dueDate?: Date;
  labels: TodoLabel[];
  subtasks: TodoSubtask[];
  project?: TodoProject;
  onToggle: () => void;
  onPriorityCycle: () => void;
  onDueDateCycle: () => void;
  onLabelToggle: (labelId: string) => void;
  onSubtaskToggle: (subtaskId: string) => void;
  onConfirm: () => void;
}

function ExpandedCard({
  title,
  description,
  completed,
  priority,
  dueDate,
  labels,
  subtasks,
  project,
  onToggle,
  onPriorityCycle,
  onDueDateCycle,
  onLabelToggle,
  onSubtaskToggle,
  onConfirm,
}: ExpandedCardProps) {
  const [isDescExpanded, setIsDescExpanded] = useState(false);

  return (
    <motion.div
      layout
      layoutId="todo-card"
      transition={layoutMorphTransition}
      className={clsx(
        "relative w-[34rem] p-5 rounded-2xl",
        "bg-zinc-900/90 backdrop-blur-sm",
        "border border-zinc-800/60",
        "shadow-xl shadow-black/20"
      )}
      style={{ willChange: "transform", originX: 0, originY: 0 }}
    >
      {/* Content fades in during morph */}
      <motion.div 
        className="flex items-start gap-4"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.15, delay: 0.05 }}
      >
        {/* Checkbox */}
        <div className="shrink-0 mt-0.5">
          <Checkbox
            checked={completed}
            priority={priority}
            onChange={onToggle}
          />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 space-y-3">
          {/* Title */}
          <motion.h3
            className={clsx(
              "text-base font-semibold leading-snug",
              completed ? "text-zinc-500 line-through" : "text-zinc-100"
            )}
            animate={{ opacity: completed ? 0.5 : 1 }}
            transition={quickTransition}
          >
            {title}
          </motion.h3>

          {/* Description */}
          {description && (
            <motion.button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsDescExpanded(!isDescExpanded);
              }}
              className={clsx(
                "text-left text-sm w-full",
                completed ? "text-zinc-600" : "text-zinc-400"
              )}
            >
              <motion.p
                animate={{ opacity: completed ? 0.4 : 0.8 }}
                transition={quickTransition}
                className={clsx(!isDescExpanded && "line-clamp-2")}
              >
                {description}
              </motion.p>
              {description.length > 80 && (
                <motion.span 
                  className="text-xs text-zinc-500 mt-1 inline-flex items-center gap-1"
                  animate={{ opacity: isDescExpanded ? 0.5 : 0.7 }}
                >
                  {isDescExpanded ? (
                    <>Show less <HugeiconsIcon icon={ArrowUp01Icon} className="w-3 h-3" /></>
                  ) : (
                    <>Show more <HugeiconsIcon icon={ArrowDown01Icon} className="w-3 h-3" /></>
                  )}
                </motion.span>
              )}
            </motion.button>
          )}

          {/* Meta Row */}
          <motion.div className="flex flex-wrap items-center gap-2" layout>
            <DueDateBadge
              dueDate={dueDate}
              completed={completed}
              onCycle={onDueDateCycle}
            />

            {project && <ProjectBadge project={project} />}

            {labels.map((label) => (
              <LabelBadge
                key={label.id}
                label={label}
                onToggle={() => onLabelToggle(label.id)}
              />
            ))}

            <PriorityBadge
              priority={priority}
              onCycle={onPriorityCycle}
              disabled={completed}
            />
          </motion.div>

          {/* Subtasks */}
          {subtasks.length > 0 && (
            <SubtasksSection
              subtasks={subtasks}
              onToggleSubtask={onSubtaskToggle}
            />
          )}

          {/* Confirm Button */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...quickTransition, delay: 0.1 }}
            className="pt-2"
          >
            <motion.button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onConfirm();
              }}
              className={clsx(
                "w-full py-2.5 px-4 rounded-xl",
                "bg-emerald-500 text-white font-semibold text-sm",
                "focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2",
                "cursor-pointer select-none",
                "shadow-lg shadow-emerald-500/25"
              )}
              whileTap={tapAnimation}
              transition={snappySpring}
            >
              <span className="flex items-center justify-center gap-2">
                <svg className="w-4 h-4" viewBox="0 0 16 16" fill="none">
                  <path
                    d="M3 8L7 12L13 4"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                Confirm & Close
              </span>
            </motion.button>
          </motion.div>
        </div>
      </motion.div>

      {/* Completion Effect */}
      <AnimatePresence>
        {completed && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={quickTransition}
            className="absolute inset-0 rounded-2xl pointer-events-none"
            style={{
              background: "radial-gradient(circle at 20% 30%, rgba(16, 185, 129, 0.08) 0%, transparent 50%)",
            }}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// ============================================================================
// Main TodoItem Component
// ============================================================================

export function TodoItem({
  id,
  title,
  description,
  completed,
  priority,
  dueDate,
  labels,
  subtasks,
  project,
  onToggleComplete,
  onPriorityChange,
  onDueDateChange,
  onSubtaskToggle,
  onLabelToggle,
  onStatusChange,
  onClick,
  className,
}: TodoItemProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [status, setStatus] = useState<TodoStatus>("pending");
  const [localLabels, setLocalLabels] = useState(labels || []);
  const [localPriority, setLocalPriority] = useState(priority);
  const [localDueDate, setLocalDueDate] = useState<Date | undefined>(
    dueDate ? (typeof dueDate === "string" ? new Date(dueDate) : dueDate) : undefined
  );
  const [localSubtasks, setLocalSubtasks] = useState(subtasks || []);

  const handleToggle = useCallback(() => {
    onToggleComplete?.(id, !completed);
  }, [id, completed, onToggleComplete]);

  const handlePriorityCycle = useCallback(() => {
    const currentIndex = priorityOrder.indexOf(localPriority);
    const nextIndex = (currentIndex + 1) % priorityOrder.length;
    const nextPriority = priorityOrder[nextIndex];
    setLocalPriority(nextPriority);
    onPriorityChange?.(id, nextPriority);
  }, [id, localPriority, onPriorityChange]);

  const handleDueDateCycle = useCallback(() => {
    const nextDate = getNextDueDate(localDueDate);
    setLocalDueDate(nextDate);
    onDueDateChange?.(id, nextDate);
  }, [id, localDueDate, onDueDateChange]);

  const handleLabelToggle = useCallback((labelId: string) => {
    setLocalLabels(prev => 
      prev.map(l => l.id === labelId ? { ...l, active: !(l.active !== false) } : l)
    );
    onLabelToggle?.(id, labelId);
  }, [id, onLabelToggle]);

  const handleSubtaskToggle = useCallback((subtaskId: string) => {
    setLocalSubtasks(prev =>
      prev.map(s => s.id === subtaskId ? { ...s, completed: !s.completed } : s)
    );
    onSubtaskToggle?.(id, subtaskId, !localSubtasks.find(s => s.id === subtaskId)?.completed);
  }, [id, localSubtasks, onSubtaskToggle]);

  const handleOpen = useCallback(() => {
    setIsExpanded(true);
    setStatus("in-review");
  }, []);

  const handleConfirm = useCallback(() => {
    setIsExpanded(false);
    setStatus("reviewed");
    onStatusChange?.(id, "reviewed");
  }, [id, onStatusChange]);

  const handleClick = useCallback(() => {
    onClick?.(id);
  }, [id, onClick]);

  return (
    <LayoutGroup>
      <div className={clsx("relative", className)} onClick={handleClick}>
        <AnimatePresence mode="popLayout" initial={false}>
          {isExpanded ? (
            <ExpandedCard
              key="expanded"
              id={id}
              title={title}
              description={description}
              completed={completed}
              priority={localPriority}
              dueDate={localDueDate}
              labels={localLabels}
              subtasks={localSubtasks}
              project={project}
              onToggle={handleToggle}
              onPriorityCycle={handlePriorityCycle}
              onDueDateCycle={handleDueDateCycle}
              onLabelToggle={handleLabelToggle}
              onSubtaskToggle={handleSubtaskToggle}
              onConfirm={handleConfirm}
            />
          ) : (
            <CollapsedPill
              key="collapsed"
              title={title}
              priority={localPriority}
              status={status}
              onOpen={handleOpen}
            />
          )}
        </AnimatePresence>
      </div>
    </LayoutGroup>
  );
}

export default TodoItem;
