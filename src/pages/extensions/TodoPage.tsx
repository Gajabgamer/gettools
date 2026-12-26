import React, { useState } from 'react';
import ExtensionDemo from './ExtensionDemo';
import { createTask, today, Task } from './todo/model';
import TaskBoard from './todo/TaskBoard';

function sample(): Task[] {
  return [
    {
      ...createTask('Plan the weekend hike', 'Personal', today()),
      starred: true,
      steps: ['Choose a trail', 'Download the map', 'Pack water'].map(
        (title, i) => ({
          id: crypto.randomUUID(),
          title,
          done: i === 0,
          spent: 0
        })
      )
    },
    createTask('Book a campsite', 'Personal', today(1))
  ];
}
export default function TodoPage() {
  const [tasks, setTasks] = useState(sample),
    [version, reset] = useState(0);
  return (
    <ExtensionDemo
      slug="to-do"
      onReset={() => {
        setTasks(sample());
        reset((v) => v + 1);
      }}
    >
      <TaskBoard
        key={version}
        tasks={tasks}
        change={async ({ task, patch, purge }) =>
          setTasks((current) => {
            const rest = current.filter((t) => t.id !== task.id);
            return purge
              ? rest
              : [{ ...task, ...patch, updated: Date.now() }, ...rest];
          })
        }
      />
    </ExtensionDemo>
  );
}
