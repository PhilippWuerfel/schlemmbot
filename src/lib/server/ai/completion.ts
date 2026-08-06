export function assertSuccessfulFinish(reason: string, operation: string): void {
	if (reason !== 'stop') throw new Error(`${operation} ended with finish reason: ${reason}`);
}
