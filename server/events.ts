import type { Response } from 'express';

class WorkshopEventsHub {
  private readonly clients = new Map<string, Set<Response>>();

  public subscribe(workshopId: string, res: Response): () => void {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.write(`event: connected\ndata: ${JSON.stringify({ workshopId, ts: Date.now() })}\n\n`);

    let set = this.clients.get(workshopId);
    if (!set) {
      set = new Set();
      this.clients.set(workshopId, set);
    }
    set.add(res);

    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        // handled by close
      }
    }, 20000);

    return () => {
      clearInterval(heartbeat);
      set?.delete(res);
    };
  }

  public emit(workshopId: string, event: string, payload: unknown): void {
    const set = this.clients.get(workshopId);
    if (!set) return;
    const wire = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const res of set) {
      try {
        res.write(wire);
      } catch {
        set.delete(res);
      }
    }
  }
}

export const workshopHub = new WorkshopEventsHub();
