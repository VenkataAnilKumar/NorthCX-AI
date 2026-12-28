/**
 * Which agent sidebar entry owns the current route: "Tasks" or "Scheduled
 * tasks". Scheduled tasks stay a collection of the tasks route
 * (`/tasks?collection=scheduled`) so existing links keep resolving. Task
 * details stay under "Tasks".
 */
export const resolveAgentTaskNavEntry = ({
  pathname,
  search,
}: {
  pathname: string;
  search: string;
}): 'scheduled' | 'tasks' | undefined => {
  if (pathname.endsWith('/tasks')) {
    return new URLSearchParams(search).get('collection') === 'scheduled' ? 'scheduled' : 'tasks';
  }

  if (pathname.includes('/task/')) return 'tasks';

  return undefined;
};
