import { useState } from "react";
import { TodoItem, type TodoSubtask } from "./components/ui/todo-item";

// Static date for demo - using relative date
const DEMO_OVERDUE = new Date("2025-12-16T00:00:00Z");

interface Todo {
  id: string;
  title: string;
  description?: string;
  completed: boolean;
  priority: "high" | "medium" | "low" | "none";
  dueDate?: Date;
  labels?: { id: string; name: string; color?: string; active?: boolean }[];
  subtasks?: TodoSubtask[];
  project?: { id: string; name: string; color?: string };
}

const demoTodo: Todo = {
  id: "1",
  title: "Review pull requests",
  description: "Check and review the pending pull requests on GitHub. Make sure to test the changes locally before approving.",
  completed: false,
  priority: "high",
  dueDate: DEMO_OVERDUE,
  labels: [
    { id: "1", name: "Development", color: "#3b82f6", active: true },
    { id: "2", name: "Production", color: "#10b981", active: true },
    { id: "3", name: "Deployed", color: "#8b5cf6", active: false },
  ],
  subtasks: [
    { id: "1", title: "Review PR #123", completed: true },
    { id: "2", title: "Review PR #124", completed: false },
  ],
  project: { id: "1", name: "GAIA UI", color: "#8b5cf6" },
};

function App() {
  const [todo, setTodo] = useState<Todo>(demoTodo);

  const handleToggleComplete = (_id: string, completed: boolean) => {
    setTodo((prev) => ({ ...prev, completed }));
  };

  return (
    <div className="min-h-screen bg-zinc-950 flex items-center justify-center p-4">
      <TodoItem
        id={todo.id}
        title={todo.title}
        description={todo.description}
        completed={todo.completed}
        priority={todo.priority}
        dueDate={todo.dueDate}
        labels={todo.labels}
        subtasks={todo.subtasks}
        project={todo.project}
        onToggleComplete={handleToggleComplete}
      />
    </div>
  );
}

export default App;
