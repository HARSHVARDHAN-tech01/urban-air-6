declare module '*.cjs' {
  import type { IncomingMessage, ServerResponse } from 'node:http';

  const handler: (req: IncomingMessage, res: ServerResponse) => void;
  export default handler;
}
