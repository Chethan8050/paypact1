export type Role = "CLIENT" | "FREELANCER";

export type PublicUser = { id: string; email: string; name: string; role: Role | null };

export type BankSummary = {
  accountHolderName: string;
  accountNumberLast4: string;
  ifsc: string;
  bankName: string;
} | null;

export type Milestone = {
  id: string;
  title: string;
  description?: string | null;
  amountPaise: string;
  status: string;
  orderIndex: number;
  revisionCount: number;
  dueAt?: string | null;
  deliverableUrl?: string | null;
  submitNote?: string | null;
  revisionNote?: string | null;
  submittedAt?: string | null;
};

export type Project = {
  id: string;
  title: string;
  description?: string | null;
  status: string;
  totalAmountPaise: string;
  clientId: string;
  freelancerId: string;
  paymentLinkUrl?: string | null;
  terminationProposal?: {
    proposedBy?: string;
    freelancerAmountPaise?: string;
    note?: string | null;
  } | null;
  milestones: Milestone[];
  client?: { id: string; name: string; email: string };
  freelancer?: { id: string; name: string; email: string };
};

export type ProjectLog = {
  ledger: Array<{ id: string; type: string; amountPaise: string; createdAt: string }>;
  events: Array<{ id: string; type: string; message: string; createdAt: string }>;
};

export type MeResponse = { user: PublicUser; bank: BankSummary };
export type Health = { payments: "fake" | "razorpay"; payoutsEnabled: boolean; autoApproveAfterSeconds: number };
