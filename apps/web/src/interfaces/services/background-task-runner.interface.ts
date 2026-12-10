export interface BackgroundTaskRunner {
  run(task: () => Promise<void>): void;
}
