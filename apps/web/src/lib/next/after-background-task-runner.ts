import { after } from "next/server";

import type { BackgroundTaskRunner } from "@/interfaces/services/background-task-runner.interface";

export class AfterBackgroundTaskRunner implements BackgroundTaskRunner {
  run(task: () => Promise<void>): void {
    after(task);
  }
}
