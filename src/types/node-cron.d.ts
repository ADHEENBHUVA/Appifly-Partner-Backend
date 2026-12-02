declare module 'node-cron' {
  export function schedule(
    cronExpression: string,
    func: () => void,
  ): { stop: () => void; start: () => void };
}
