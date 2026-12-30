import React from "react";
import { Card, Badge } from "@/components/ui/primitives";

export default function LegalPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Community Rules, Safety & Legal Checklist</h1>
        <p className="mt-1 text-sm text-muted">
          Planning checklist aligned with the CampusNest Full-Stack Web Project Plan. Not legal advice — consult a lawyer and CA before public launch.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="space-y-2">
          <Badge tone="primary">DPDP Act & Rules</Badge>
          <p className="text-sm text-ink">
            Main duties take effect 13 May 2027. Accounts are strictly for adults (18+). Users grant explicit consent, can export or delete their data anytime from Account, and breaches are reported.
          </p>
        </Card>

        <Card className="space-y-2">
          <Badge tone="warning">No In-App Payments</Badge>
          <p className="text-sm text-ink">
            This version handles no payments. Rent, vegetables, and books are paid directly by UPI or cash. Any future online payment must use an RBI-authorised payment aggregator.
          </p>
        </Card>

        <Card className="space-y-2">
          <Badge tone="success">E-Commerce Grievance Officer</Badge>
          <p className="text-sm text-ink">
            Complaints acknowledged within <strong>48 hours</strong> and resolved within <strong>one month</strong>.
            <br />
            Grievance Officer: <strong>Sourav Mukherjee</strong> (grievance@campusnest.in)
          </p>
        </Card>

        <Card className="space-y-2">
          <Badge tone="danger">Privacy & Aadhaar Rule</Badge>
          <p className="text-sm text-ink">
            CampusNest <strong>never</strong> collects or stores Aadhaar photocopies or PDFs. Owner identity checks are done offline only.
          </p>
        </Card>

        <Card className="space-y-2">
          <Badge tone="warning">FSSAI Licence (Vegetables)</Badge>
          <p className="text-sm text-ink">
            The FSSAI central licence must be active before live public vegetable orders open. Delivery partners are ID-checked and hand over orders at the gate.
          </p>
        </Card>

        <Card className="space-y-2">
          <Badge tone="neutral">Copyright & Books</Badge>
          <p className="text-sm text-ink">
            Only original printed books may be listed. Photocopies, pirated copies, PDFs, and library books are prohibited and removed immediately.
          </p>
        </Card>
      </div>

      <Card id="sponsors" className="space-y-3">
        <h2 className="text-lg font-bold text-ink">Three-strike conduct policy & Sponsors</h2>
        <ul className="list-inside list-disc space-y-1 text-sm text-ink">
          <li><strong>No discrimination:</strong> No religion or caste filters or rules are allowed.</li>
          <li><strong>Verified reviews only:</strong> Only after a confirmed stay, delivered order, or completed book sale.</li>
          <li><strong>Strikes:</strong> 1st = Warning · 2nd = 7-day block · 3rd = Ban. Fraud or safety threats trigger an immediate ban.</li>
          <li><strong>Sponsors:</strong> Always labelled &ldquo;Sponsored&rdquo;. No pop-ups, no betting, loan, or broker ads, and no ads aimed at under-18s. Paying never changes a trust level.</li>
        </ul>
      </Card>
    </div>
  );
}
