import { DatabaseSync } from 'node:sqlite';

export type PostingStatus = 'processing' | 'posted' | 'returned';

export interface PostingReport {
  refundId: string;
  sequence: number;
  status: PostingStatus;
}

/** Sequence numbers come from the provider and are local to a refund. */
export class RefundPostingJournal {
  private readonly db: DatabaseSync;

  constructor(filename = ':memory:') {
    this.db = new DatabaseSync(filename);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS posting_reports (
        refund_id TEXT NOT NULL,
        sequence INTEGER NOT NULL CHECK (sequence > 0),
        status TEXT NOT NULL CHECK (status IN ('processing', 'posted', 'returned')),
        PRIMARY KEY (refund_id, sequence)
      ) STRICT
    `);
  }

  record({ refundId, sequence, status }: PostingReport): void {
    if (typeof refundId !== 'string' || !refundId.trim() || !Number.isSafeInteger(sequence) || sequence < 1) {
      throw new Error('Expected a refund ID and positive integer sequence');
    }
    const inserted = this.db.prepare(`
      INSERT INTO posting_reports (refund_id, sequence, status) VALUES (?, ?, ?)
      ON CONFLICT (refund_id, sequence) DO NOTHING
    `).run(refundId, sequence, status);
    if (inserted.changes === 0) {
      const existing = this.db.prepare(
        'SELECT status FROM posting_reports WHERE refund_id = ? AND sequence = ?'
      ).get(refundId, sequence);
      if (existing?.status !== status) throw new Error('Conflicting provider report');
    }
  }

  latest(refundId: string): PostingStatus | 'awaiting-report' {
    const row = this.db.prepare(`
      SELECT status FROM posting_reports
      WHERE refund_id = ? ORDER BY sequence DESC LIMIT 1
    `).get(refundId);
    return (row?.status as PostingStatus | undefined) ?? 'awaiting-report';
  }

  close(): void {
    this.db.close();
  }
}
