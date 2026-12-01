// An error that stops the command with a message a person can act on. `code` is the exit
// code: 1 when the export has problems, 2 when the command could not run.
export class PipelineError extends Error {
  constructor(message, code = 1) {
    super(message);
    this.code = code;
  }
}
